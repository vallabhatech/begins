import csv
import tempfile
import unittest
from pathlib import Path

from experiments.bank_history import write_bank_history_cases
from experiments.case_report import write_short_window_cases
from experiments.metrics import assess


class MetricSemanticsTests(unittest.TestCase):
    def test_recall_is_undefined_for_a_no_positive_cohort(self):
        metrics, _ = assess(
            ["tx-a", "tx-b", "tx-c"],
            [0, 0, 0],
            [0.9, 0.8, 0.1],
        )
        self.assertEqual(metrics["known_positive"], 0)
        self.assertIsNone(metrics["recall_at_5pct"])

    def test_unknown_labels_are_separate_from_known_label_precision(self):
        metrics, _ = assess(
            ["tx-a", "tx-b", "tx-c", "tx-d"],
            [1, 0, -1, -1],
            [0.9, 0.8, 0.7, 0.6],
        )
        self.assertEqual(metrics["known_positive"], 1)
        self.assertEqual(metrics["unknown"], 2)
        self.assertEqual(metrics["top_20"]["reviewed"], 4)
        self.assertEqual(metrics["top_20"]["known"], 2)
        self.assertEqual(metrics["top_20"]["precision_among_known"], 0.5)
        self.assertEqual(metrics["top_20"]["confirmed_yield"], 0.25)

    def test_empty_known_top_k_has_undefined_precision(self):
        metrics, _ = assess(
            ["tx-a", "tx-b"],
            [-1, -1],
            [0.9, 0.8],
        )
        self.assertIsNone(metrics["top_20"]["precision_among_known"])
        self.assertEqual(metrics["unknown"], 2)


class CaseTableTests(unittest.TestCase):
    def test_short_window_exports_miss_and_two_false_alerts_without_raw_fields(self):
        ids = [f"tx-{index:03d}" for index in range(100)]
        truth = {tx_id: (1 if index == 0 else 0) for index, tx_id in enumerate(ids)}
        fixed_ranks = {tx_id: index + 1 for index, tx_id in enumerate(ids)}
        behavioral_ranks = {tx_id: index + 1 for index, tx_id in enumerate(ids)}
        scores = {
            tx_id: (0.2 if index == 0 else 1.9 - index / 1000, 0.2)
            for index, tx_id in enumerate(ids)
        }
        alerts = [
            {"seed": ids[1], "fixed": True, "behavioral": True},
            {"seed": ids[2], "fixed": True, "behavioral": True},
        ]

        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "cases.csv"
            summary = write_short_window_cases(
                output,
                ids,
                truth,
                scores,
                {"fixed": fixed_ranks, "behavioral": behavioral_ranks},
                alerts,
            )
            with output.open(encoding="utf-8", newline="") as stream:
                rows = list(csv.DictReader(stream))

        self.assertEqual(summary["missed_debits"], 1)
        self.assertEqual(summary["false_alert_examples"], 2)
        self.assertEqual(sum(row["case_type"] == "missed_debit" for row in rows), 1)
        self.assertEqual(sum(row["case_type"] == "false_alert_example" for row in rows), 2)
        self.assertNotIn("account", rows[0])
        self.assertNotIn("amount", rows[0])
        self.assertIn("funding ratio", rows[0]["explanation"])

    def test_bank_070_explains_v1_detections_lost_by_v2(self):
        ids = ["tx-hit-a", "tx-hit-b", "tx-hit-c", "tx-missed"]
        truth = {tx_id: 1 for tx_id in ids}
        scores = {
            "tx-hit-a": (1.8, 1.8),
            "tx-hit-b": (1.7, 1.7),
            "tx-hit-c": (1.9, 1.9),
            "tx-missed": (0.3, 0.3),
        }
        ranks = {
            "fixed": {tx_id: index + 1 for index, tx_id in enumerate(ids)},
            "behavioral": {tx_id: index + 1 for index, tx_id in enumerate(ids)},
        }
        alerts = [
            {
                "seed": tx_id,
                "fixed": True,
                "behavioral": False,
                "profile": {"history_days": 4, "burst_senders": 2, "fan_in_z": 1.5},
            }
            for tx_id in ids[:3]
        ]

        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "cases.csv"
            summary = write_bank_history_cases(
                output, ids, truth, scores, ranks, alerts
            )
            with output.open(encoding="utf-8", newline="") as stream:
                rows = list(csv.DictReader(stream))

        self.assertEqual(summary["v1_caught_labeled_debits"], 3)
        self.assertEqual(summary["v2_caught_labeled_debits"], 0)
        self.assertEqual(rows[0]["v2_history_days"], "4")
        self.assertIn("did not exceed 3.0", rows[0]["explanation"])


if __name__ == "__main__":
    unittest.main()
