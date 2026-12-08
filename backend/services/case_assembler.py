"""Point-in-time triage. Accounts are namespaced by bank and currency."""

from collections import defaultdict, deque, Counter
from datetime import datetime
from decimal import Decimal
from itertools import groupby, chain
from functools import lru_cache
from math import nextafter, inf
from statistics import mean, pstdev

DAY = 86400


@lru_cache(maxsize=65536)
def seconds(ts):
    return datetime.fromisoformat(ts).timestamp()


def sender(event):
    return (event["from_bank"], event["from_account"], event["currency"])


def recipient(event):
    return (event["to_bank"], event["to_account"], event["receiving_currency"])


def counterpart(event, account):
    return recipient(event)[:2] if sender(event) == account else sender(event)[:2]


def profile(history, t, account):
    # Exclude the current 30-minute burst from the reference distribution.
    recent = []
    slots = defaultdict(set)
    cadence = []
    partners = set()
    inflow = Decimal(0)
    outflow = Decimal(0)
    oldest = t
    for clock, event in history:
        if clock >= t or clock < t - 30 * DAY or sender(event) == recipient(event):
            continue
        oldest = min(oldest, clock)
        inbound = recipient(event) == account
        if inbound:
            inflow += Decimal(event["received"])
        else:
            outflow += Decimal(event["amount"])
        if clock >= t - 7 * DAY:
            partners.add(counterpart(event, account))
        if clock >= t - 1800:
            if inbound:
                recent.append(event)
        elif inbound:
            days_ago = int((t - clock) // DAY)
            if days_ago and (t - clock) % DAY <= 1800:
                slots[days_ago].add(sender(event)[:2])
        else:
            cadence.append(int(seconds(event["event_time"]) % DAY // 3600))
    days = min(29, int((t - oldest - 1800) // DAY))
    counts = [len(slots[n]) for n in range(1, days + 1)]
    # Compare to the same trailing 30-minute UTC window on previous complete days.
    burst = len({sender(event)[:2] for event in recent})
    z = (burst - mean(counts)) / max(1, pstdev(counts)) if days >= 3 else None
    return {
        "rolling_30d_inflow_count": sum(
            sender(event) != recipient(event)
            and recipient(event) == account
            and t - 30 * DAY <= clock < t
            for clock, event in history
        ),
        "rolling_30d_outflow_ratio": float(outflow / inflow) if inflow else None,
        "unique_counterparties_7d": len(partners),
        "typical_settlement_cadence": (
            Counter(cadence).most_common(1)[0][0] if cadence else None
        ),
        "history_days": max(0, days),
        "fan_in_z": z,
        "burst_senders": burst,
    }


def bounds(paid, suspect, known_other=None):
    """One proposed source, immediately before this debit. Unknown opening balance is unbounded."""
    if paid <= 0:
        return None
    upper = min(paid, suspect) / paid
    lower = (
        max(Decimal(0), paid - known_other) / paid
        if known_other is not None
        else Decimal(0)
    )
    return {
        "min_tainted_share": float(lower),
        "max_tainted_share": float(upper),
        "pro_rata_share": (
            float(suspect / (suspect + known_other))
            if known_other is not None and suspect + known_other
            else None
        ),
        "status": "MIXED_POOL_UNCERTAINTY",
    }


def allocation(history, account, seed, credit):
    # Point estimates assume the minimum opening funds required by the visible ledger.
    movements = []
    for _, row in history:
        if row["event_time"] > seed["event_time"] or sender(row) == recipient(row):
            continue
        delta = (
            Decimal(row["received"])
            if recipient(row) == account
            else -Decimal(row["amount"])
        )
        movements.append((row["event_time"], row["tx_id"], delta))
    movements.sort()
    paid = Decimal(seed["amount"])
    balance = Decimal(0)
    low = Decimal(0)
    for _, _, delta in movements:
        balance += delta
        low = min(low, balance)
    opening = max(-low, paid - balance)
    balance = opening
    share = Decimal(0)
    ahead = opening
    fifo = Decimal(0)
    seen = False
    for _, tx, delta in movements:
        if delta > 0:
            if tx == credit["tx_id"]:
                share += delta
                fifo = delta
                seen = True
            elif not seen:
                ahead += delta
        else:
            share *= 1 + delta / balance if balance else 0
            debit = -delta
            use = min(ahead, debit)
            ahead -= use
            fifo = max(Decimal(0), fifo - (debit - use))
        balance += delta
    result = bounds(paid, Decimal(credit["received"]))
    if result:
        result.update(
            pro_rata_share=float(share / balance) if balance else None,
            fifo_share=float(min(fifo, max(Decimal(0), paid - ahead)) / paid),
            assumed_opening=str(opening),
        )
    return result


def analyze(events, candidate_ids=None):
    """Score a history window and optionally emit alerts only for newly ingested IDs.

    Supplying candidate_ids avoids recreating old case projections on every import.
    Context events still participate in the point-in-time history and profile.
    """
    history = defaultdict(deque)
    event_windows = defaultdict(list)
    profiles = {}
    scored = {}
    alerts = []
    order = sorted(events, key=lambda event: (event["observed_at"], event["tx_id"]))
    for observed, group in groupby(order, key=lambda event: event["observed_at"]):
        t = seconds(observed)
        batch = list(group)
        batch_profiles = {}
        # Equal receipt times have no reliable intra-batch order.
        for event in batch:
            account = sender(event)
            past = history[account]
            while past and past[0][0] < t - 30 * DAY:
                past.popleft()
            end = seconds(event["event_time"])
            slot = int(end // 1800)
            # Look up past arrivals by occurrence window; delayed records may
            # belong to an older slot than the current receipt.
            window = sorted(
                (
                    row
                    for row in chain(
                        event_windows.get((account, slot - 1), ()),
                        event_windows.get((account, slot), ()),
                    )
                    if end - 1800 <= seconds(row["event_time"]) <= end
                    and seconds(row["observed_at"]) >= t - 30 * DAY
                ),
                key=lambda row: (row["observed_at"], row["tx_id"]),
            )
            credits = [
                row
                for row in window
                if recipient(row) == account
                and sender(row) != account
                and end - 1800 <= seconds(row["event_time"]) <= end
            ]
            start = min_time(credits) if credits else None
            debits = [
                row
                for row in window
                if start
                and sender(row) == account
                and recipient(row) != account
                and start <= row["event_time"] <= event["event_time"]
            ]
            total = sum(
                (Decimal(row["received"]) for row in credits), Decimal(0)
            )
            paid = Decimal(event["amount"])
            ratio = (
                float(
                    (
                        paid
                        + sum((Decimal(row["amount"]) for row in debits), Decimal(0))
                    )
                    / total
                )
                if total and recipient(event) != account
                else 0.0
            )
            fixed = paid > 0 and ratio >= 0.65
            if fixed and account not in batch_profiles:
                batch_profiles[account] = profile(past, t, account)
            current_profile = batch_profiles.get(account)
            deviation = current_profile["fan_in_z"] if current_profile else None
            changed = fixed and deviation is not None and deviation > 3
            # Scores provide an ordering within each threshold band, including cold starts.
            score1 = int(fixed) + min(ratio, 1)
            score2 = (
                int(changed) * 4
                + int(fixed)
                + min(ratio, 1)
                + (max(0, min(deviation or 0, 8)) / 10 if fixed else 0)
            )
            scored[event["tx_id"]] = (score1, score2)
            if fixed and (
                candidate_ids is None or event["tx_id"] in candidate_ids
            ):
                alerts.append(
                    {
                        "seed": event["tx_id"],
                        "account": list(account),
                        "observed_at": observed,
                        "fixed": True,
                        "behavioral": changed,
                        "ratio": ratio,
                        "profile": current_profile,
                        "evidence": [row["tx_id"] for row in credits + debits]
                        + [event["tx_id"]],
                        "attribution_source": credits[0]["tx_id"],
                        "score": score2,
                    }
                )
        for event in batch:
            for account in {sender(event), recipient(event)}:
                history[account].append((t, event))
                event_windows[
                    (account, int(seconds(event["event_time"]) // 1800))
                ].append(event)
    if order:
        end = nextafter(seconds(order[-1]["observed_at"]), inf)
        profiles = {
            account: profile(past, end, account)
            for account, past in history.items()
        }
    return alerts, profiles, scored


def min_time(records):
    return min(record["event_time"] for record in records)


def assemble(events, seed, hours=24):
    """Time-respecting backward/forward paths, constrained to the seed event's horizon."""
    t = seconds(seed["event_time"])
    span = hours * 3600
    rows = sorted(
        (
            row
            for row in events
            if abs(seconds(row["event_time"]) - t) <= span
        ),
        key=lambda row: (row["event_time"], row["tx_id"]),
    )
    selected = {seed["tx_id"]}
    for reverse in (False, True):
        frontier = {sender(seed) if reverse else recipient(seed)}
        path = rows[::-1] if reverse else rows
        for when, batch in groupby(path, key=lambda row: row["event_time"]):
            if (reverse and when > seed["event_time"]) or (
                not reverse and when < seed["event_time"]
            ):
                continue
            reached = set()
            for row in batch:
                source, target = (
                    (recipient(row), sender(row))
                    if reverse
                    else (sender(row), recipient(row))
                )
                if source in frontier:
                    selected.add(row["tx_id"])
                    reached.add(target)
            frontier.update(reached)
    return [row for row in rows if row["tx_id"] in selected]
