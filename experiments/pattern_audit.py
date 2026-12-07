"""Evaluate assembled test cases against IBM's separately published pattern file."""

from collections import defaultdict
import csv
import hashlib
import json
from backend.services.case_assembler import assemble
from experiments.elliptic import hashfile


def audit(path, events, alerts, test_start):
    lookup = defaultdict(set)
    kinds = {}
    group = None
    with open(path, encoding="utf-8-sig") as f:
        for line_number, text in enumerate(f, 1):
            if text.startswith("BEGIN LAUNDERING ATTEMPT"):
                group = str(line_number)
                kinds[group] = text.split(" - ", 1)[-1].split(":")[0].strip()
            elif text.startswith("END"):
                group = None
            elif group and text.strip():
                fields = next(csv.reader([text]))
                digest = hashlib.sha256(json.dumps(fields[:10]).encode()).hexdigest()
                lookup[digest].add(group)
    index = {e["tx_id"]: e for e in events}

    def groups(e):
        return lookup.get(e["tx_id"].split("-")[1], ())

    present = defaultdict(set)
    for e in events:
        for group in groups(e):
            present[group].add(e["tx_id"])
    test = [a for a in alerts if a["observed_at"] >= test_start]
    found = {"fixed": set(), "behavioral": set()}
    best = 0
    # Allow only records received by this case's seed time.
    for candidate in test:
        seed = index[candidate["seed"]]
        trail = assemble(
            [e for e in events if e["observed_at"] <= seed["observed_at"]], seed
        )
        hits = defaultdict(set)
        for e in trail:
            for g in groups(e):
                hits[g].add(e["tx_id"])
        best = max([best] + [len(ids) for ids in hits.values()])
        for policy in found:
            if candidate[policy]:
                found[policy].update(g for g, ids in hits.items() if len(ids) >= 2)
    return {
        "pattern_file_sha256": hashfile(path),
        "patterns_with_any_visible_row": len(present),
        "patterns_with_at_least_two_visible_rows": sum(
            len(ids) >= 2 for ids in present.values()
        ),
        "visible_pattern_types": sorted({kinds[g] for g in present}),
        "most_same_pattern_edges_in_a_test_alert": best,
        "patterns_with_two_edges_in_test_alert": {k: len(v) for k, v in found.items()},
        "scope": "Full mixed-bank benchmark view. Denominator covers the selected slice. Repeated identical observable rows are ambiguous.",
    }
