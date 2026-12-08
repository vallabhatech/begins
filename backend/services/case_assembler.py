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


def sender(e):
    return (e["from_bank"], e["from_account"], e["currency"])


def recipient(e):
    return (e["to_bank"], e["to_account"], e["receiving_currency"])


def counterpart(e, account):
    return recipient(e)[:2] if sender(e) == account else sender(e)[:2]


def profile(history, t, account):
    # Exclude the current 30-minute burst from the reference distribution.
    recent = []
    slots = defaultdict(set)
    cadence = []
    partners = set()
    inflow = Decimal(0)
    outflow = Decimal(0)
    oldest = t
    for clock, e in history:
        if clock >= t or clock < t - 30 * DAY or sender(e) == recipient(e):
            continue
        oldest = min(oldest, clock)
        inbound = recipient(e) == account
        if inbound:
            inflow += Decimal(e["received"])
        else:
            outflow += Decimal(e["amount"])
        if clock >= t - 7 * DAY:
            partners.add(counterpart(e, account))
        if clock >= t - 1800:
            if inbound:
                recent.append(e)
        elif inbound:
            days_ago = int((t - clock) // DAY)
            if days_ago and (t - clock) % DAY <= 1800:
                slots[days_ago].add(sender(e)[:2])
        else:
            cadence.append(int(seconds(e["event_time"]) % DAY // 3600))
    days = min(29, int((t - oldest - 1800) // DAY))
    counts = [len(slots[n]) for n in range(1, days + 1)]
    # Compare to the same trailing 30-minute UTC window on previous complete days.
    burst = len({sender(e)[:2] for e in recent})
    z = (burst - mean(counts)) / max(1, pstdev(counts)) if days >= 3 else None
    return {
        "rolling_30d_inflow_count": sum(
            sender(e) != recipient(e)
            and recipient(e) == account
            and t - 30 * DAY <= clock < t
            for clock, e in history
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


def bounds(paid, suspect):
    """Conservative source-share bounds when the account's opening balance is unknown."""
    if paid <= 0 or suspect <= 0:
        return None
    upper = min(paid, suspect)
    return {
        "min_tainted_share": 0.0,
        "max_tainted_share": float(upper / paid),
        "min_tainted_amount": "0",
        "max_tainted_amount": format(upper, "f"),
        "status": "BOUNDED_UNKNOWN_OPENING_BALANCE",
        "bounds_basis": (
            "The lower bound remains zero because an unobserved opening balance may fund "
            "the debit. The upper bound cannot exceed either the nominated source credit "
            "or the target debit."
        ),
    }


def allocation(history, account, seed, credit):
    """Estimate one source credit's contribution using visible, same-currency movements.

    FIFO and pro-rata values are conditional estimates under the minimum opening balance
    consistent with the visible movements and target debit. They are not ownership proof.
    """
    paid = Decimal(seed["amount"])
    if not credit:
        return {
            "min_tainted_share": None,
            "max_tainted_share": None,
            "fifo_share": None,
            "pro_rata_share": None,
            "assumed_opening": None,
            "status": "UNCOMPUTABLE",
            "estimate_status": "UNAVAILABLE",
            "reason": "MISSING_SOURCE_CREDIT",
            "currency": account[2],
            "source_amount": None,
            "debit_amount": format(paid, "f"),
            "known_prior_debit_amount": "0",
            "known_prior_debit_count": 0,
            "known_prior_credit_amount": "0",
            "known_prior_credit_count": 0,
            "visible_movement_count": 0,
            "ambiguous_event_times": [],
            "opening_balance_assumption": None,
        }

    suspect = Decimal(credit["received"])
    source_currency = recipient(credit)[2]
    debit_currency = sender(seed)[2]
    metadata = {
        "currency": account[2],
        "source_currency": source_currency,
        "debit_currency": debit_currency,
        "source_amount": format(suspect, "f"),
        "debit_amount": format(paid, "f"),
        "known_prior_debit_amount": "0",
        "known_prior_debit_count": 0,
        "known_prior_credit_amount": "0",
        "known_prior_credit_count": 0,
        "visible_movement_count": 0,
        "ambiguous_event_times": [],
        "opening_balance_assumption": (
            "Minimum opening balance needed to keep visible same-currency movements "
            "non-negative and to fund the target debit."
        ),
    }

    def unavailable(reason):
        return {
            **metadata,
            "min_tainted_share": None,
            "max_tainted_share": None,
            "fifo_share": None,
            "pro_rata_share": None,
            "assumed_opening": None,
            "status": "UNCOMPUTABLE",
            "estimate_status": "UNAVAILABLE",
            "reason": reason,
        }

    if paid <= 0:
        return unavailable("NON_POSITIVE_TARGET_DEBIT")
    if suspect <= 0:
        return unavailable("NON_POSITIVE_SOURCE_CREDIT")
    if sender(seed) != account or recipient(credit) != account:
        return unavailable("SOURCE_AND_DEBIT_ACCOUNT_OR_CURRENCY_MISMATCH")
    source_time = seconds(credit["event_time"])
    debit_time = seconds(seed["event_time"])
    if source_time >= debit_time:
        return unavailable("SOURCE_NOT_STRICTLY_BEFORE_TARGET_DEBIT")
    if seconds(credit["observed_at"]) >= seconds(seed["observed_at"]):
        return unavailable("SOURCE_NOT_AVAILABLE_AT_DEBIT_DECISION")

    movements = []
    for _, row in history:
        if row["event_time"] > seed["event_time"] or sender(row) == recipient(row):
            continue
        if recipient(row) == account:
            delta = Decimal(row["received"])
        elif sender(row) == account:
            delta = -Decimal(row["amount"])
        else:
            continue
        movements.append((row["event_time"], row["tx_id"], delta, row))
    movements.sort(key=lambda item: (item[0], item[1]))

    if not any(row["tx_id"] == credit["tx_id"] for _, _, _, row in movements):
        return unavailable("SOURCE_CREDIT_OUTSIDE_VISIBLE_HISTORY")

    prior_debits = [
        row for _, _, delta, row in movements
        if sender(row) == account
        and source_time < seconds(row["event_time"]) < debit_time
        and delta < 0
    ]
    prior_credits = [
        row for _, _, delta, row in movements
        if row["tx_id"] != credit["tx_id"]
        and recipient(row) == account
        and source_time < seconds(row["event_time"]) < debit_time
        and delta > 0
    ]
    known_debits = sum((Decimal(row["amount"]) for row in prior_debits), Decimal(0))
    known_credits = sum((Decimal(row["received"]) for row in prior_credits), Decimal(0))
    metadata.update(
        known_prior_debit_amount=format(known_debits, "f"),
        known_prior_debit_count=len(prior_debits),
        known_prior_credit_amount=format(known_credits, "f"),
        known_prior_credit_count=len(prior_credits),
        visible_movement_count=len(movements),
    )

    # A transaction-id tie-break would invent a FIFO order for simultaneous ledger
    # movements. Preserve the conservative bounds, but withhold point estimates.
    event_counts = Counter(event_time for event_time, _, _, _ in movements)
    ambiguous = sorted(ts for ts, count in event_counts.items() if count > 1)
    if ambiguous:
        conservative = bounds(paid, suspect)
        return {
            **metadata,
            **conservative,
            "fifo_share": None,
            "pro_rata_share": None,
            "assumed_opening": None,
            "status": "BOUNDS_ONLY",
            "estimate_status": "AMBIGUOUS_EQUAL_EVENT_TIME",
            "reason": (
                "Multiple same-currency movements share an event timestamp. Their "
                "intra-timestamp order is unknown, so FIFO and pro-rata point estimates "
                "are withheld rather than ordered by transaction ID."
            ),
            "ambiguous_event_times": ambiguous,
        }

    balance = Decimal(0)
    low = Decimal(0)
    for _, _, delta, _ in movements:
        balance += delta
        low = min(low, balance)
    opening = max(-low, paid - balance)

    balance = opening
    ahead = opening
    fifo = Decimal(0)
    share = Decimal(0)
    seen = False
    for _, tx, delta, row in movements:
        if delta > 0:
            if tx == credit["tx_id"]:
                share += delta
                fifo = delta
                seen = True
            elif not seen:
                ahead += delta
        else:
            debit = -delta
            share *= max(Decimal(0), (balance - debit) / balance) if balance else 0
            if not seen:
                ahead = max(Decimal(0), ahead - debit)
            else:
                use = min(ahead, debit)
                ahead -= use
                fifo = max(Decimal(0), fifo - (debit - use))
        balance += delta

    result = bounds(paid, suspect)
    if result:
        result.update(
            **metadata,
            fifo_share=float(min(fifo, max(Decimal(0), paid - ahead)) / paid),
            pro_rata_share=float(share / balance) if balance else None,
            assumed_opening=format(opening, "f"),
            estimate_status="CONDITIONAL_MINIMUM_OPENING_BALANCE",
            estimate_assumption=(
                "Prior debits consume earlier FIFO funds first. Pro-rata debits reduce "
                "the nominated credit in proportion to its share of the visible pool. "
                "Only movements in the account's exact currency are included."
            ),
            limitations=[
                "The actual opening balance is not supplied; the minimum consistent balance is an assumption.",
                "Unobserved transactions and incomplete source history can change FIFO and pro-rata estimates.",
                "The bounds are not proof of beneficial ownership, tracing certainty, or recoverable funds.",
            ],
        )
    return result


def analyze(events):
    history = defaultdict(deque)
    event_windows = defaultdict(list)
    profiles = {}
    scored = {}
    alerts = []
    order = sorted(events, key=lambda e: (e["observed_at"], e["tx_id"]))
    for observed, group in groupby(order, key=lambda e: e["observed_at"]):
        t = seconds(observed)
        batch = list(group)
        batch_profiles = {}
        # Equal receipt times have no reliable intra-batch order.
        for e in batch:
            account = sender(e)
            past = history[account]
            while past and past[0][0] < t - 30 * DAY:
                past.popleft()
            end = seconds(e["event_time"])
            slot = int(end // 1800)
            # Look up past arrivals by occurrence window; delayed records may
            # belong to an older slot than the current receipt.
            window = sorted(
                (
                    r
                    for r in chain(
                        event_windows.get((account, slot - 1), ()),
                        event_windows.get((account, slot), ()),
                    )
                    if end - 1800 <= seconds(r["event_time"]) <= end
                    and seconds(r["observed_at"]) >= t - 30 * DAY
                ),
                key=lambda r: (r["observed_at"], r["tx_id"]),
            )
            credits = [
                r
                for r in window
                if recipient(r) == account
                and sender(r) != account
                and end - 1800 <= seconds(r["event_time"]) <= end
            ]
            start = min_time(credits) if credits else None
            debits = [
                r
                for r in window
                if start
                and sender(r) == account
                and recipient(r) != account
                and start <= r["event_time"] <= e["event_time"]
            ]
            total = sum((Decimal(r["received"]) for r in credits), Decimal(0))
            paid = Decimal(e["amount"])
            ratio = (
                float((paid + sum(Decimal(r["amount"]) for r in debits)) / total)
                if total and recipient(e) != account
                else 0.0
            )
            fixed = paid > 0 and ratio >= 0.65
            if fixed and account not in batch_profiles:
                batch_profiles[account] = profile(past, t, account)
            p = batch_profiles.get(account)
            deviation = p["fan_in_z"] if p else None
            changed = fixed and deviation is not None and deviation > 3
            # Scores provide an ordering within each threshold band, including cold starts.
            score1 = int(fixed) + min(ratio, 1)
            score2 = (
                int(changed) * 4
                + int(fixed)
                + min(ratio, 1)
                + (max(0, min(deviation or 0, 8)) / 10 if fixed else 0)
            )
            scored[e["tx_id"]] = (score1, score2)
            if fixed:
                alerts.append(
                    {
                        "seed": e["tx_id"],
                        "account": list(account),
                        "observed_at": observed,
                        "fixed": True,
                        "behavioral": changed,
                        "ratio": ratio,
                        "profile": p,
                        "evidence": [r["tx_id"] for r in credits + debits]
                        + [e["tx_id"]],
                        "attribution_source": credits[0]["tx_id"],
                        "score": score2,
                    }
                )
        for e in batch:
            for acct in {sender(e), recipient(e)}:
                history[acct].append((t, e))
                event_windows[(acct, int(seconds(e["event_time"]) // 1800))].append(e)
    if order:
        end = nextafter(seconds(order[-1]["observed_at"]), inf)
        profiles = {acct: profile(past, end, acct) for acct, past in history.items()}
    return alerts, profiles, scored


def min_time(records):
    return min(r["event_time"] for r in records)


def assemble(events, seed, hours=24):
    """Time-respecting backward/forward paths, constrained to the seed event's horizon."""
    t = seconds(seed["event_time"])
    span = hours * 3600
    rows = sorted(
        (r for r in events if abs(seconds(r["event_time"]) - t) <= span),
        key=lambda r: (r["event_time"], r["tx_id"]),
    )
    selected = {seed["tx_id"]}
    for reverse in (False, True):
        frontier = {sender(seed) if reverse else recipient(seed)}
        path = rows[::-1] if reverse else rows
        for when, batch in groupby(path, key=lambda r: r["event_time"]):
            if (reverse and when > seed["event_time"]) or (
                not reverse and when < seed["event_time"]
            ):
                continue
            reached = set()
            for r in batch:
                source, target = (
                    (recipient(r), sender(r)) if reverse else (sender(r), recipient(r))
                )
                if source in frontier:
                    selected.add(r["tx_id"])
                    reached.add(target)
            frontier.update(reached)
    return [r for r in rows if r["tx_id"] in selected]
