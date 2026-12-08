import hashlib

from .ledger import parse, stamp
from .case_assembler import analyze, assemble, seconds


def collect_rows(existing, rows, home, source, received):
    """Reconcile one parsed file against stable source transaction identifiers."""
    if not home.strip() or not source.strip():
        raise ValueError("Home and source bank are required")
    partner = home != source
    received = stamp(received) if partner else None
    if len(rows) > 10000:
        raise ValueError("Maximum 10,000 rows per import")

    by_id = {event["tx_id"]: event for event in existing}
    new = []
    skipped = duplicates = 0
    for row in rows:
        if source not in (row["from_bank"], row["to_bank"]):
            skipped += 1
            continue
        row.update(
            source_bank=source,
            source_observed_at=row["observed_at"],
        )
        if partner:
            row["observed_at"] = max(row["observed_at"], received)

        key = row["tx_id"]
        if key in by_id:
            previous = by_id[key]
            # The same transaction may be present in both the sending-bank and
            # receiving-bank exports. Reconcile it by immutable transaction
            # fields; only a repeated import from the same source must preserve
            # its original source-observation timestamp.
            same_source = row["source_bank"] == previous["source_bank"]
            immutable = (
                "event_time",
                "from_bank",
                "from_account",
                "to_bank",
                "to_account",
                "amount",
                "currency",
                "received",
                "receiving_currency",
                "payment_rail",
                "channel",
                "identity_method",
            )
            if (same_source and row["source_observed_at"] != previous["source_observed_at"]) or any(
                row[field] != previous[field] for field in immutable
            ):
                raise ValueError("Conflicting transaction ID: " + key)
            duplicates += 1
            continue

        by_id[key] = row
        new.append(row)

    return new, {
        "accepted": len(new),
        "out_of_scope": skipped,
        "duplicates": duplicates,
        "source_bank": source,
        "partner_received_at": received,
    }


def collect(existing, text, home, source, received):
    return collect_rows(existing, parse(text), home, source, received)


def discover(events, home, hours=24, candidate_ids=None):
    alerts, profiles, _ = analyze(events, candidate_ids=candidate_ids)
    cases = []
    # Both queues use the same candidate set. A case stays attached to its triggering debit.
    for alert in sorted(
        alerts,
        key=lambda item: (-item["score"], item["observed_at"], item["seed"]),
    ):
        if alert["account"][0] != home:
            continue
        alert["id"] = "DISC-" + hashlib.sha256(alert["seed"].encode()).hexdigest()[:16]
        cases.append(alert)
    return cases, profiles


def detail(events, home, case, hours=24):
    index = {event["tx_id"]: event for event in events}
    trail = assemble(events, index[case["seed"]], hours)
    # Include trigger evidence (e.g. inbound to the sender) even on equal-time boundaries.
    related = {event["tx_id"]: event for event in trail}
    for key in case["evidence"]:
        related[key] = index[key]
    rows = sorted(related.values(), key=lambda event: (event["observed_at"], event["tx_id"]))
    # A historical event behind a later-received bridge becomes visible only when
    # the whole path is supported. Propagate the latest receipt along each path.
    from .case_assembler import sender, recipient, allocation, DAY
    from itertools import groupby

    seed = index[case["seed"]]
    account = sender(seed)
    receipt = seconds(seed["observed_at"])
    prior = [
        (seconds(event["observed_at"]), event)
        for event in events
        if account in (sender(event), recipient(event))
        and receipt - 30 * DAY <= seconds(event["observed_at"]) < receipt
    ]
    attribution = allocation(prior, account, seed, index[case["attribution_source"]])
    visible_at = {
        key: (index[key]["observed_at"], 0) for key in case["evidence"]
    }
    downstream = {case["seed"]}
    for reverse in (False, True):
        reachable = {
            sender(seed) if reverse else recipient(seed): (seed["observed_at"], 0)
        }
        ordered = sorted(
            trail,
            key=lambda event: (event["event_time"], event["tx_id"]),
            reverse=reverse,
        )
        for when, group in groupby(ordered, key=lambda event: event["event_time"]):
            if (
                reverse
                and when > seed["event_time"]
                or not reverse
                and when < seed["event_time"]
            ):
                continue
            arrivals = {}
            for event in group:
                source_account, target = (
                    (recipient(event), sender(event))
                    if reverse
                    else (sender(event), recipient(event))
                )
                if source_account not in reachable:
                    continue
                anchor_time, depth = reachable[source_account]
                available = (max(event["observed_at"], anchor_time), depth + 1)
                key = event["tx_id"]
                if not reverse:
                    downstream.add(key)
                visible_at[key] = min(visible_at.get(key, available), available)
                arrivals[target] = min(arrivals.get(target, available), available)
            for target, available in arrivals.items():
                reachable[target] = min(reachable.get(target, available), available)

    rows.sort(
        key=lambda event: (
            visible_at[event["tx_id"]],
            event["observed_at"],
            event["tx_id"],
        )
    )
    rows = [
        {**event, "linked_at": visible_at[event["tx_id"]][0]}
        for event in rows
    ]
    withdrawals = [
        event
        for event in rows
        if event["tx_id"] in downstream
        and event["channel"].lower() in {"atm", "cash-out", "cash withdrawal"}
    ]
    return {
        **case,
        "attribution": attribution,
        "events": rows,
        "external_banks": sorted(
            {
                bank
                for event in rows
                for bank in (event["from_bank"], event["to_bank"])
                if bank != home
            }
        ),
        "cashouts": [
            {
                "id": event["tx_id"],
                "event_time": event["event_time"],
                "observed_at": event["observed_at"],
                "lead_seconds": seconds(event["event_time"])
                - seconds(case["observed_at"]),
            }
            for event in withdrawals
        ],
    }
