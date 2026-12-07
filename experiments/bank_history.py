"""Secondary longitudinal check. Sample accounts before reading outcome labels."""

import argparse, csv, hashlib, io, json
from functools import lru_cache
from pathlib import Path
from backend.services.case_assembler import analyze
from backend.services.ledger import IBM, read_csv
from experiments.metrics import assess
from experiments.elliptic import hashfile


@lru_cache(maxsize=80000)
def in_cohort(account):
    return hashlib.sha256(account.encode()).digest()[0] < 8


def run(path, bank="070"):
    selected = []
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        if next(reader) != IBM:
            raise ValueError("Expected original HI-Small")
        for row in reader:
            if (row[1] == bank and in_cohort(row[2])) or (
                row[3] == bank and in_cohort(row[4])
            ):
                selected.append(row)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(IBM)
    w.writerows(selected)
    buf.seek(0)
    pairs = list(read_csv(buf, with_labels=True))
    events = [e for e, _ in pairs]
    truth = {e["tx_id"]: label for e, label in pairs}
    alerts, _, scores = analyze(events)
    debits = [
        e for e in events if e["from_bank"] == bank and in_cohort(e["from_account"])
    ]
    result = {
        "source_sha256": hashfile(path),
        "bank": bank,
        "cohort": "first SHA-256 byte of home account < 8",
        "rows": len(events),
        "sampled_debits": len(debits),
        "sampled_accounts_with_debits": len({e["from_account"] for e in debits}),
        "splits": "Sep 1–5 warmup; Sep 6–7 validation; Sep 8 onward test. No threshold tuning.",
        "scope": "All observable source rows involving sampled accounts. Rank only their debits; labels used after scoring.",
    }
    for phase, lo, hi in [
        ("validation", "2022-09-06", "2022-09-08"),
        ("test", "2022-09-08", "Z"),
    ]:
        ids = [e["tx_id"] for e in debits if lo <= e["observed_at"] < hi]
        selected_ids = set(ids)
        reference = None
        result[phase] = {}
        for index, policy in enumerate(("fixed", "behavioral")):
            metrics, reference = assess(
                ids, [truth[i] for i in ids], [scores[i][index] for i in ids], reference
            )
            fired = [a for a in alerts if a["seed"] in selected_ids and a[policy]]
            result[phase][policy] = {
                **metrics,
                "threshold_alerts": len(fired),
                "labeled_alerts": sum(truth[a["seed"]] for a in fired),
            }
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source")
    parser.add_argument("output", type=Path)
    parser.add_argument("--bank", default="070")
    a = parser.parse_args()
    a.output.write_text(json.dumps(run(a.source, a.bank), indent=2) + "\n")
