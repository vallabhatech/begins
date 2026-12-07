"""Re-run pinned SCRN benchmarks and compare them to committed baselines."""

# Set numerical-library thread limits before importing NumPy or scikit-learn.
import os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "2"

import argparse
import csv
import hashlib
import importlib.metadata
import json
import platform
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

try:
    import resource as _resource
except ImportError:  # Windows does not provide the resource module.
    _resource = None

from experiments.bank_history import run as run_bank_history
from experiments.evaluate_scn import ibm as run_ibm
from experiments.elliptic import evaluate as run_elliptic

REPO_ROOT = Path(__file__).resolve().parents[1]
RESULTS_DIR = REPO_ROOT / "experiments" / "results"
EXPECTED_VERSIONS = {
    "numpy": "2.3.5",
    "pandas": "2.2.3",
    "scikit-learn": "1.8.0",
}
PINNED_INPUTS = {
    "HI-Small_Trans.csv": "b19d39f515523373f991b689c07e11e7b0b95c17a2c27a87d91584ae16c5b040",
    "HI-Small_Patterns.txt": "2c546b5ce6009e73851f0139af053cf845f08bf92f3bc82fe1eb937dec2ef39b",
    "elliptic_txs_features.csv": "fd7f83573443c9e302e371d3f110e3b6224160f5d1ed8a287757936127800ff0",
    "elliptic_txs_classes.csv": "93e2e7b2405c735ba752bf6ba06b947561deddd1f5a8fc91e46f6a4c0e439493",
    "elliptic_txs_edgelist.csv": "a35053ba68a98e4382cae2ba65b9d9e36b23b6439e02dff084971b1b72a5156e",
}


def sha256_file(path):
    digest = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def find_unique(root, filename):
    matches = sorted(path for path in root.rglob(filename) if path.is_file())
    if len(matches) != 1:
        raise FileNotFoundError(
            f"Expected exactly one {filename} under the supplied data directory; found {len(matches)}"
        )
    return matches[0]


def verify_runtime():
    if sys.version_info[:2] != (3, 12):
        raise RuntimeError(
            f"Python 3.12 is required; found {platform.python_version()}"
        )
    versions = {}
    for package, expected in EXPECTED_VERSIONS.items():
        actual = importlib.metadata.version(package)
        versions[package] = actual
        if actual != expected:
            raise RuntimeError(
                f"{package} must be {expected}; found {actual}. "
                "Install experiments/requirements.txt."
            )
    return versions


def peak_rss_bytes():
    if _resource is None:
        return None
    try:
        value = _resource.getrusage(_resource.RUSAGE_SELF).ru_maxrss
    except (AttributeError, OSError):
        return None
    # Linux reports KiB; macOS reports bytes.
    return int(value if sys.platform == "darwin" else value * 1024)


def code_revision():
    try:
        result = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=REPO_ROOT,
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def case_table_summary(path):
    with path.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    short_window = [
        row for row in rows if row["dataset"] == "ibm_short_window"
    ]
    bank_070 = [
        row for row in rows if row["dataset"] == "ibm_bank_070_multi_day"
    ]
    short_labeled = [row for row in short_window if row["ground_truth"] == "illicit"]
    bank_labeled = [row for row in bank_070 if row["ground_truth"] == "illicit"]
    return {
        "rows": len(rows),
        "ibm_short_window_missed_debits": sum(
            row["case_type"] == "missed_debit" for row in short_labeled
        ),
        "ibm_short_window_false_alert_examples": sum(
            row["case_type"] == "false_alert_example" for row in short_window
        ),
        "bank_070_labeled_debits": len(bank_labeled),
        "bank_070_v1_caught_labeled_debits": sum(
            row["v1_threshold_alert"] == "true" for row in bank_labeled
        ),
        "bank_070_v2_caught_labeled_debits": sum(
            row["v2_threshold_alert"] == "true" for row in bank_labeled
        ),
        "bank_070_v1_detections_lost_by_v2": sum(
            row["v1_threshold_alert"] == "true"
            and row["v2_threshold_alert"] == "false"
            for row in bank_labeled
        ),
        "exported_fields": (
            "benchmark, case type, hash-derived transaction ID, label, policy scores, "
            "ranks, alert decisions, funding ratio and historical behavioral signals; "
            "no raw accounts, names, timestamps or amounts"
        ),
    }


def measure(name, operation, timings):
    wall_start = time.perf_counter()
    cpu_start = time.process_time()
    value = operation()
    timings[name] = {
        "wall_seconds": round(time.perf_counter() - wall_start, 6),
        "cpu_seconds": round(time.process_time() - cpu_start, 6),
        "process_peak_rss_bytes_after_stage": peak_rss_bytes(),
    }
    return value


def reproduce(data_dir, output_dir):
    started_at = datetime.now(timezone.utc).isoformat()
    versions = verify_runtime()
    root = Path(data_dir).expanduser().resolve(strict=True)
    if not root.is_dir():
        raise NotADirectoryError(f"Data directory is not a directory: {root}")

    located = {
        filename: find_unique(root, filename) for filename in PINNED_INPUTS
    }
    elliptic_parents = {
        located[name].parent
        for name in (
            "elliptic_txs_features.csv",
            "elliptic_txs_classes.csv",
            "elliptic_txs_edgelist.csv",
        )
    }
    if len(elliptic_parents) != 1:
        raise ValueError("Place all three Elliptic CSV files in the same directory")

    input_hashes = {}
    for filename, expected_hash in PINNED_INPUTS.items():
        actual_hash = sha256_file(located[filename])
        input_hashes[filename] = actual_hash
        if actual_hash != expected_hash:
            raise ValueError(
                f"Input hash mismatch for {filename}: expected {expected_hash}, got {actual_hash}. "
                "Use the exact benchmark release used by the committed results."
            )

    output_dir = Path(output_dir).expanduser().resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    timings = {}
    cases_path = output_dir / "benchmark_cases.csv"

    generated = {
        "ibm.json": {
            "ibm": measure(
                "ibm_short_window",
                lambda: run_ibm(
                    located["HI-Small_Trans.csv"],
                    10000,
                    patterns=located["HI-Small_Patterns.txt"],
                    cases_out=cases_path,
                ),
                timings,
            )
        },
        "bank_070.json": measure(
            "bank_070_multi_day",
            lambda: run_bank_history(
                located["HI-Small_Trans.csv"], "070", cases_out=cases_path
            ),
            timings,
        ),
        "bank_001.json": measure(
            "bank_001_multi_day",
            lambda: run_bank_history(located["HI-Small_Trans.csv"], "001"),
            timings,
        ),
        "elliptic.json": {
            "elliptic": measure(
                "elliptic",
                lambda: run_elliptic(next(iter(elliptic_parents))),
                timings,
            )
        },
    }

    comparisons = {}
    for filename, result in generated.items():
        destination = output_dir / filename
        write_json(destination, result)
        committed_path = RESULTS_DIR / filename
        if not committed_path.is_file():
            comparisons[filename] = {
                "matches_committed": False,
                "reason": "committed reference file is missing",
            }
            continue
        committed = json.loads(committed_path.read_text(encoding="utf-8"))
        comparisons[filename] = {
            "matches_committed": result == committed,
            "committed_reference": str(committed_path.relative_to(REPO_ROOT)),
        }

    case_summary = case_table_summary(cases_path)
    bank_070 = generated["bank_070.json"]
    if case_summary["bank_070_labeled_debits"] != bank_070["test"]["fixed"]["known_positive"]:
        raise RuntimeError("Case table positive denominator does not match bank-070 JSON")
    if case_summary["bank_070_v1_caught_labeled_debits"] != bank_070["test"]["fixed"]["labeled_alerts"]:
        raise RuntimeError("Case table V1 catches do not match bank-070 JSON")
    if case_summary["bank_070_v2_caught_labeled_debits"] != bank_070["test"]["behavioral"]["labeled_alerts"]:
        raise RuntimeError("Case table V2 catches do not match bank-070 JSON")
    if case_summary["bank_070_v1_detections_lost_by_v2"] != 3:
        raise RuntimeError("Expected three bank-070 V1 detections lost by V2")
    if case_summary["ibm_short_window_false_alert_examples"] != 2:
        raise RuntimeError("The IBM short-window case export must include two false-alert examples")

    finished_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "format_version": 1,
        "started_at_utc": started_at,
        "finished_at_utc": finished_at,
        "code_revision": code_revision(),
        "runtime": {
            "python": platform.python_version(),
            "implementation": platform.python_implementation(),
            "platform": platform.platform(),
            "machine": platform.machine(),
            "cpu_count": os.cpu_count(),
            "packages": versions,
            "thread_limits": {
                "OPENBLAS_NUM_THREADS": os.environ["OPENBLAS_NUM_THREADS"],
                "OMP_NUM_THREADS": os.environ["OMP_NUM_THREADS"],
            },
        },
        "inputs_sha256": input_hashes,
        "experiment_resources": timings,
        "case_table": case_summary,
        "committed_json_comparison": comparisons,
    }
    write_json(output_dir / "run_metadata.json", metadata)

    mismatches = [
        filename
        for filename, comparison in comparisons.items()
        if not comparison["matches_committed"]
    ]
    print(f"Generated benchmark JSON and case table in: {output_dir}")
    print(f"Case table summary: {case_summary}")
    if mismatches:
        print("Committed JSON differs for: " + ", ".join(mismatches), file=sys.stderr)
        print("Generated outputs were retained for inspection.", file=sys.stderr)
        return 1
    print("All four generated JSON files match the committed baselines.")
    return 0


def main():
    parser = argparse.ArgumentParser(
        description="Re-run the pinned IBM and Elliptic SCRN benchmarks."
    )
    parser.add_argument(
        "--data-dir",
        required=True,
        help="Directory containing the original IBM downloads and Elliptic CSV files",
    )
    parser.add_argument(
        "--output-dir",
        default=REPO_ROOT / "experiments" / ".reproduction-output",
        help="Directory for generated JSON, sanitized case CSV and run metadata",
    )
    args = parser.parse_args()
    try:
        return reproduce(args.data_dir, args.output_dir)
    except (FileNotFoundError, NotADirectoryError, RuntimeError, ValueError) as error:
        print(f"Reproduction failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
