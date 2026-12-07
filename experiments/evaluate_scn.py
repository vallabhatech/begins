"""Run with python -m experiments.evaluate_scn. Input files remain local."""

import argparse
import csv
import heapq
import json
from experiments.pattern_audit import audit
from experiments.demo_slice import write_mixed
from pathlib import Path
from backend.services.ledger import IBM, read_csv
from backend.services.case_assembler import analyze
from experiments.elliptic import evaluate, hashfile
from experiments.metrics import assess
from experiments.case_report import write_short_window_cases


def ibm(path, size, demo=None, start="2022/09/02 12:00", patterns=None, mixed=None, cases_out=None):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        header = next(reader)
        if header != IBM:
            raise ValueError("Expected original IBM header")
        # Original file is not chronologically sorted. Stable ties use physical source row.
        sample = heapq.nsmallest(
            size,
            (pair for pair in enumerate(reader, 2) if pair[1][0] >= start),
            key=lambda pair: (pair[1][0], pair[0]),
        )
    import io

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(header)
    writer.writerows(row for _, row in sample)
    buf.seek(0)
    pairs = list(read_csv(buf, with_labels=True))
    events = [e for e, _ in pairs]
    truth = {e["tx_id"]: label for e, label in pairs}
    times = sorted({e["observed_at"] for e in events})
    if len(times) < 3:
        raise ValueError("At least three distinct timestamps required")
    split = [times[int(len(times) * q)] for q in (0.6, 0.8)]
    alerts, _, scores = analyze(events)
    result = {
        "source_sha256": hashfile(path),
        "slice": f"first {size} rows on/after {start}; physical row ties",
        "rows": len(events),
        "positive_rows": sum(truth.values()),
        "first_time": times[0],
        "last_time": times[-1],
        "validation_starts": split[0],
        "test_starts": split[1],
        "warmup": "first 60% of distinct minutes",
        "fixed_threshold": 0.65,
        "behavioral_threshold": 3,
        "training": "unsupervised rolling history; thresholds fixed before evaluation",
        "receipt_assumption": "event time equals receipt time, UTC assumed",
        "case_target": "review seed's outgoing row; chain membership and merchant identity unavailable",
    }
    test_ids = []
    test_ranks = {"fixed": {}, "behavioral": {}}
    for phase, lo, hi in [("validation", split[0], split[1]), ("test", split[1], "Z")]:
        ids = [e["tx_id"] for e in events if lo <= e["observed_at"] < hi]
        ref = None
        result[phase] = {}
        for i, model in enumerate(("fixed", "behavioral")):
            metrics, ref = assess(
                ids, [truth[k] for k in ids], [scores[k][i] for k in ids], ref
            )
            decisions = [a for a in alerts if lo <= a["observed_at"] < hi and a[model]]
            result[phase][model] = {
                **metrics,
                "threshold_alerts": len(decisions),
                "labeled_alerts": sum(truth[a["seed"]] for a in decisions),
            }
            if phase == "test":
                test_ranks[model] = {
                    tx_id: int(rank) for tx_id, rank in zip(ids, ref, strict=True)
                }
        if phase == "test":
            test_ids = ids
    if patterns:
        result["pattern_audit"] = audit(patterns, events, alerts, split[1])
    if mixed:
        write_mixed([row for _, row in sample], mixed)
    if demo:
        with open(demo, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(header)
            w.writerows(row for _, row in sample[:5000])
    if cases_out is not None:
        write_short_window_cases(
            cases_out, test_ids, truth, scores, test_ranks, alerts
        )
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--ibm")
    parser.add_argument("--elliptic")
    parser.add_argument("--rows", type=int, default=10000)
    parser.add_argument("--demo-out")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--patterns")
    parser.add_argument("--mixed-demo-out")
    parser.add_argument("--cases-out", type=Path)
    args = parser.parse_args()
    if not (args.ibm or args.elliptic):
        parser.error("Provide an original dataset path")
    result = {}
    if args.ibm:
        result["ibm"] = ibm(
            args.ibm,
            args.rows,
            args.demo_out,
            patterns=args.patterns,
            mixed=args.mixed_demo_out,
            cases_out=args.cases_out,
        )
    if args.elliptic:
        result["elliptic"] = evaluate(args.elliptic)
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
