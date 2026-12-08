import hashlib
from .ledger import parse, stamp
from .case_assembler import analyze, assemble, seconds


def collect(existing, text, home, source, received):
    if not home.strip() or not source.strip():
        raise ValueError("Home and source bank are required")
    partner = home != source
    received = stamp(received) if partner else None
    rows = parse(text)
    if len(rows) > 10000:
        raise ValueError("Maximum 10,000 rows per import")
    by_id = {e["tx_id"]: e for e in existing}
    new = []
    skipped = duplicates = 0
    for row in rows:
        if source not in (row["from_bank"], row["to_bank"]):
            skipped += 1
            continue
        row.update(source_bank=source, source_observed_at=row["observed_at"])
        if partner:
            row["observed_at"] = max(row["observed_at"], received)
        key = row["tx_id"]
        if key in by_id:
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
            )
            same_source = row["source_bank"] == by_id[key]["source_bank"]
            if (
                same_source
                and row["source_observed_at"] != by_id[key]["source_observed_at"]
            ) or any(row[k] != by_id[key][k] for k in immutable):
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


def discover(events, home, hours=24):
    alerts, profiles, _ = analyze(events)
    cases = []
    # Both queues use the same candidate set. A case stays attached to its triggering debit.
    for a in sorted(alerts, key=lambda a: (-a["score"], a["observed_at"], a["seed"])):
        if a["account"][0] != home:
            continue
        a["id"] = "DISC-" + hashlib.sha256(a["seed"].encode()).hexdigest()[:16]
        cases.append(a)
    return cases, profiles


def detail(events, home, case, hours=24):
    index = {e["tx_id"]: e for e in events}
    seed_id = case["seed"]
    if seed_id not in index:
        raise ValueError("Case seed is missing from the ledger")
    seed = index[seed_id]
    trail = assemble(events, seed, hours)
    related = {e["tx_id"]: e for e in trail}
    for key in case["evidence"]:
        if key in index:
            related[key] = index[key]

    from .case_assembler import sender, recipient, allocation, DAY
    from itertools import groupby

    account = sender(seed)
    receipt = seconds(seed["observed_at"])
    prior = [
        (seconds(e["observed_at"]), e)
        for e in events
        if account in (sender(e), recipient(e))
        and receipt - 30 * DAY <= seconds(e["observed_at"]) < receipt
    ]
    attribution = allocation(
        prior, account, seed, index.get(case.get("attribution_source"))
    )

    # A path becomes knowable only when every edge on it has been received.
    # The minimum key is (first available time, hop count, transaction-id path,
    # direction), making equal-time alternatives deterministic and row-order safe.
    best = {
        seed_id: (
            seed["observed_at"],
            0,
            (seed_id,),
            "seed",
        )
    }
    for key in case["evidence"]:
        if key in index:
            row = index[key]
            best[key] = (
                row["observed_at"],
                0,
                (key,),
                "trigger_evidence",
            )

    downstream = {seed_id}
    seed_time = seconds(seed["event_time"])
    for reverse in (False, True):
        anchor = sender(seed) if reverse else recipient(seed)
        reachable = {
            anchor: (seed["observed_at"], 0, (seed_id,))
        }
        ordered = sorted(
            trail,
            key=lambda row: (row["event_time"], row["tx_id"]),
            reverse=reverse,
        )
        for when, group in groupby(ordered, key=lambda row: row["event_time"]):
            event_clock = seconds(when)
            # Equal event times do not establish an ordering through which a
            # second edge can be traversed. The seed itself is the path anchor.
            if (reverse and event_clock >= seed_time) or (
                not reverse and event_clock <= seed_time
            ):
                continue
            arrivals = {}
            for row in group:
                key = row["tx_id"]
                if key == seed_id:
                    continue
                source, target = (
                    (recipient(row), sender(row))
                    if reverse
                    else (sender(row), recipient(row))
                )
                state = reachable.get(source)
                if state is None:
                    continue
                linked_at = max(row["observed_at"], state[0])
                path = state[2] + (key,)
                candidate = (
                    linked_at,
                    state[1] + 1,
                    path,
                    "upstream" if reverse else "downstream",
                )
                best[key] = min(best.get(key, candidate), candidate)
                arrivals[target] = min(
                    arrivals.get(target, (linked_at, state[1] + 1, path)),
                    (linked_at, state[1] + 1, path),
                )
                if not reverse:
                    downstream.add(key)
            for target, state in arrivals.items():
                reachable[target] = min(reachable.get(target, state), state)

    rows = [
        {
            **row,
            "source_observed_at": row.get("source_observed_at", row["observed_at"]),
            "linked_at": best[key][0],
            "link_depth": best[key][1],
            "link_path": list(best[key][2]),
            "link_direction": best[key][3],
        }
        for key, row in related.items()
        if key in best
    ]
    rows.sort(
        key=lambda row: (
            row["linked_at"],
            row["link_depth"],
            row["observed_at"],
            row["tx_id"],
        )
    )

    forward_rows = [
        row for row in trail
        if row["tx_id"] in downstream and row["tx_id"] in best
    ]
    if not forward_rows:
        forward_rows = [seed]
    boundary_map = {}
    for row in forward_rows:
        endpoint = recipient(row)
        has_later_edge = any(
            other["tx_id"] != row["tx_id"]
            and sender(other) == endpoint
            and seconds(other["event_time"]) > seconds(row["event_time"])
            for other in forward_rows
        )
        if has_later_edge:
            continue
        key = endpoint
        disclosed = any(
            other.get("source_bank") == endpoint[0]
            for other in forward_rows
        )
        status = (
            "DISCLOSED_TRAIL_END"
            if disclosed
            else "EXTERNAL_UNOBSERVED"
            if endpoint[0] != home
            else "HOME_LEDGER_END"
        )
        entry = boundary_map.setdefault(
            key,
            {
                "bank": endpoint[0],
                "account": endpoint[1],
                "currency": endpoint[2],
                "status": status,
                "last_transaction_ids": [],
            },
        )
        entry["last_transaction_ids"].append(row["tx_id"])
    trail_boundaries = [
        {
            **entry,
            "last_transaction_ids": sorted(set(entry["last_transaction_ids"])),
        }
        for _, entry in sorted(boundary_map.items())
    ]

    withdrawals = [
        row
        for row in rows
        if row["tx_id"] in downstream
        and row["channel"].lower() in {"atm", "cash-out", "cash withdrawal"}
    ]
    return {
        **case,
        "attribution": attribution,
        "events": rows,
        "trail_boundaries": trail_boundaries,
        "external_banks": sorted(
            {bank for row in rows for bank in (row["from_bank"], row["to_bank"]) if bank != home}
        ),
        "cashouts": [
            {
                "id": row["tx_id"],
                "event_time": row["event_time"],
                "observed_at": row["observed_at"],
                "source_observed_at": row.get("source_observed_at", row["observed_at"]),
                "linked_at": best[row["tx_id"]][0],
                "link_path": list(best[row["tx_id"]][2]),
                "lead_seconds": seconds(row["event_time"]) - seconds(case["observed_at"]),
            }
            for row in withdrawals
        ],
    }
