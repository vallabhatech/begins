import unittest
from pathlib import Path
from backend.services.discovery import collect, detail, discover
from backend.services.ledger import parse, IBM

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / "public/examples/home.csv").read_text()
PARTNER = (ROOT / "public/examples/partner.csv").read_text()
RESPONSE = "2025-05-08T17:44:00Z"


class LedgerTest(unittest.TestCase):
    def setUp(self):
        self.events, self.receipt = collect([], HOME, "A", "A", "")
        self.cases, self.profiles = discover(self.events, "A")
        self.seed = next(c for c in self.cases if c["behavioral"])

    def test_import_scope_labels_and_idempotence(self):
        new, receipt = collect(self.events, HOME, "A", "A", "")
        self.assertFalse(new)
        self.assertEqual(receipt["duplicates"], 22)
        self.assertFalse(collect([], PARTNER, "A", "A", "")[0])
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            collect(self.events, HOME.replace(",8000,", ",7999,"), "A", "A", "")
        with self.assertRaises(ValueError):
            parse(HOME.replace("tx_id", "case_id"))
        with self.assertRaises(ValueError):
            parse(HOME.replace("tx_id", "tx_id,is_laundering"))
        header = ",".join(IBM)
        raw = "2022/09/01 00:00,001,A,002,B,90,EUR,100,USD,Wire,"
        a = parse(header + "\n" + raw + "1")[0]
        self.assertEqual(a, parse(header + "\n" + raw + "0")[0])
        self.assertEqual(
            (a["amount"], a["currency"], a["received"], a["receiving_currency"]),
            ("100", "USD", "90", "EUR"),
        )

    def test_policy_and_historical_consistency(self):
        self.assertEqual(len(self.cases), 9)
        self.assertEqual(
            [c["seed"] for c in self.cases if c["behavioral"]], ["ONWARD-1"]
        )
        self.assertEqual(self.seed["profile"]["fan_in_z"], 4)
        clinic = next(c for c in self.cases if c["seed"] == "CL-8-OUT")
        self.assertEqual(clinic["profile"]["fan_in_z"], 0)
        self.assertFalse(clinic["behavioral"])
        self.assertEqual(
            self.profiles[("A", "Clinic", "INR")]["rolling_30d_inflow_count"], 8
        )
        a = detail(self.events, "A", self.seed)["attribution"]
        self.assertEqual(a["min_tainted_share"], 0)
        self.assertEqual(a["max_tainted_share"], 0.225)
        self.assertAlmostEqual(a["pro_rata_share"], 45000 / 245100)
        self.assertEqual(a["fifo_share"], 0.225)

    def test_order_visibility_and_delayed_partner(self):
        self.assertEqual(self.cases, discover(self.events[::-1], "A")[0])
        self.assertFalse(detail(self.events, "A", self.seed)["cashouts"])
        new, receipt = collect(self.events, PARTNER, "A", "B", RESPONSE)
        self.assertEqual(receipt["accepted"], 1)
        case = discover(self.events + new, "A")[0][0]
        self.assertEqual(case, self.seed)
        cashout = detail(self.events + new, "A", case)["cashouts"][0]
        self.assertEqual(cashout["lead_seconds"], 540)
        self.assertEqual(cashout["observed_at"], "2025-05-08T17:44:00.000000+00:00")
        self.assertFalse(
            discover(
                [e for e in self.events if e["observed_at"] < case["observed_at"]], "A"
            )[0][0]["behavioral"]
        )
        tie = [
            (
                dict(r, observed_at=case["observed_at"])
                if r["tx_id"].startswith("PAY-")
                else r
            )
            for r in self.events
        ]
        self.assertFalse(any(c["seed"] == "ONWARD-1" for c in discover(tie, "A")[0]))

    def test_practitioner_counterexample_01_partner_disclosure_boundary(self):
        # Provisional synthetic case: this guards the boundary; it is not a claim
        # about the fields or disclosure obligations of any real bank.
        before = detail(self.events, "A", self.seed)
        self.assertEqual(before["cashouts"], [])
        self.assertFalse(any(row["source_bank"] == "B" for row in before["events"]))

        new, receipt = collect(self.events, PARTNER, "A", "B", RESPONSE)
        self.assertEqual(receipt["accepted"], 1)
        self.assertEqual(receipt["partner_received_at"], "2025-05-08T17:44:00.000000+00:00")

        after = detail(self.events + new, "A", self.seed)
        partner_rows = [row for row in after["events"] if row["source_bank"] == "B"]
        self.assertEqual([row["tx_id"] for row in partner_rows], ["B-ATM-1"])
        self.assertEqual(
            partner_rows[0]["source_observed_at"],
            "2025-05-08T17:19:00.000000+00:00",
        )
        self.assertEqual(
            partner_rows[0]["observed_at"],
            "2025-05-08T17:44:00.000000+00:00",
        )
        self.assertEqual(
            partner_rows[0]["linked_at"],
            "2025-05-08T17:44:00.000000+00:00",
        )
        self.assertEqual(after["cashouts"][0]["observed_at"], partner_rows[0]["observed_at"])

    def test_practitioner_counterexample_02_recurring_clinic_settlement(self):
        # Provisional synthetic benign lookalike, awaiting practitioner validation.
        clinic = next(c for c in self.cases if c["seed"] == "CL-8-OUT")
        self.assertTrue(clinic["fixed"])
        self.assertFalse(clinic["behavioral"])
        self.assertAlmostEqual(clinic["ratio"], 0.8)
        self.assertEqual(clinic["profile"]["fan_in_z"], 0)
        self.assertEqual(clinic["profile"]["burst_senders"], 1)
        self.assertEqual(
            self.profiles[("A", "Clinic", "INR")]["rolling_30d_inflow_count"], 8
        )

    def test_late_bridge_hides_downstream_record(self):
        # A bank B response discloses an earlier cash-out; a second later response
        # supplies the connecting debit. The cash-out belongs to this trail only then.
        first = PARTNER.replace("Transit", "Elsewhere")
        second = (
            PARTNER.replace("B-ATM-1", "B-BRIDGE")
            .replace("17:19", "17:17")
            .replace("ATM-14", "Elsewhere")
            .replace(",ATM,ATM", ",IMPS,transfer")
        )
        n1, _ = collect(self.events, first, "A", "B", RESPONSE)
        self.assertFalse(detail(self.events + n1, "A", self.seed)["cashouts"])
        n2, _ = collect(self.events + n1, second, "A", "B", "2025-05-08T18:00:00Z")
        trail = detail(self.events + n1 + n2, "A", self.seed)
        row = next(r for r in trail["events"] if r["tx_id"] == "B-ATM-1")
        ids = [r["tx_id"] for r in trail["events"]]
        self.assertLess(ids.index("B-BRIDGE"), ids.index("B-ATM-1"))
        self.assertLess(row["observed_at"], row["linked_at"])
        self.assertEqual(row["linked_at"], n2[0]["observed_at"])
        self.assertEqual(row["link_depth"], 2)
        self.assertEqual(row["link_direction"], "downstream")
        self.assertEqual(row["link_path"], ["ONWARD-1", "B-BRIDGE", "B-ATM-1"])
        self.assertEqual(row["source_observed_at"], "2025-05-08T17:19:00.000000+00:00")
        self.assertEqual(
            trail["trail_boundaries"][0]["status"], "DISCLOSED_TRAIL_END"
        )


    def test_attribution_accounts_for_prior_debits_and_currency_scope(self):
        baseline = detail(self.events, "A", self.seed)["attribution"]
        debit = {
            "tx_id": "PRE-1",
            "event_time": "2025-05-08T17:01:00.000000+00:00",
            "observed_at": "2025-05-08T17:01:00.000000+00:00",
            "source_observed_at": "2025-05-08T17:01:00.000000+00:00",
            "source_bank": "A",
            "from_bank": "A",
            "from_account": "Receipts",
            "to_bank": "A",
            "to_account": "Merchant",
            "amount": "10000",
            "currency": "INR",
            "received": "10000",
            "receiving_currency": "INR",
            "payment_rail": "IMPS",
            "channel": "transfer",
        }
        foreign_currency = {
            **debit,
            "tx_id": "FX-IN",
            "event_time": "2025-05-08T17:02:00.000000+00:00",
            "observed_at": "2025-05-08T17:02:00.000000+00:00",
            "source_observed_at": "2025-05-08T17:02:00.000000+00:00",
            "from_bank": "B",
            "from_account": "Fx",
            "to_bank": "A",
            "to_account": "Receipts",
            "amount": "1000",
            "currency": "EUR",
            "received": "1100",
            "receiving_currency": "USD",
        }
        result = detail(self.events + [debit, foreign_currency], "A", self.seed)
        attribution = result["attribution"]
        self.assertEqual(attribution["currency"], "INR")
        self.assertEqual(attribution["known_prior_debit_count"], 1)
        self.assertEqual(attribution["known_prior_debit_amount"], "10000")
        self.assertEqual(attribution["known_prior_credit_count"], 3)
        self.assertEqual(attribution["status"], "BOUNDED_UNKNOWN_OPENING_BALANCE")
        self.assertEqual(attribution["min_tainted_share"], 0)
        self.assertAlmostEqual(attribution["max_tainted_share"], 0.225)
        self.assertLess(attribution["fifo_share"], baseline["fifo_share"])
        self.assertLess(attribution["pro_rata_share"], baseline["pro_rata_share"])

    def test_equal_receipt_batches_are_row_order_invariant(self):
        equal_receipt = [
            dict(row, observed_at="2025-05-08T17:00:00.000000+00:00")
            if row["tx_id"] in {"PAY-1", "PAY-2", "PAY-3", "PAY-4"}
            else row
            for row in self.events
        ]
        case = next(
            item for item in discover(equal_receipt, "A")[0]
            if item["seed"] == self.seed["seed"]
        )
        first = detail(equal_receipt, "A", case)
        reversed_result = detail(equal_receipt[::-1], "A", case)
        self.assertEqual(first["attribution"], reversed_result["attribution"])
        self.assertEqual(
            [
                (row["tx_id"], row["linked_at"], row["link_path"])
                for row in first["events"]
            ],
            [
                (row["tx_id"], row["linked_at"], row["link_path"])
                for row in reversed_result["events"]
            ],
        )

    def test_simultaneous_account_movements_withhold_fifo_point_estimates(self):
        source = next(row for row in self.events if row["tx_id"] == "PAY-1")
        simultaneous = {
            "tx_id": "SAME-TIME-DEBIT",
            "event_time": source["event_time"],
            "observed_at": "2025-05-08T16:55:00.000000+00:00",
            "source_observed_at": "2025-05-08T16:55:00.000000+00:00",
            "source_bank": "A",
            "from_bank": "A",
            "from_account": "Receipts",
            "to_bank": "A",
            "to_account": "Merchant",
            "amount": "1000",
            "currency": "INR",
            "received": "1000",
            "receiving_currency": "INR",
            "payment_rail": "IMPS",
            "channel": "transfer",
        }
        attribution = detail(self.events + [simultaneous], "A", self.seed)["attribution"]
        self.assertEqual(attribution["estimate_status"], "AMBIGUOUS_EQUAL_EVENT_TIME")
        self.assertIsNone(attribution["fifo_share"])
        self.assertIsNone(attribution["pro_rata_share"])
        self.assertEqual(attribution["min_tainted_share"], 0)
        self.assertAlmostEqual(attribution["max_tainted_share"], 0.225)

    def test_missing_attribution_source_is_reported_as_uncomputable(self):
        case = {**self.seed, "attribution_source": "MISSING-CREDIT"}
        attribution = detail(self.events, "A", case)["attribution"]
        self.assertEqual(attribution["status"], "UNCOMPUTABLE")
        self.assertEqual(attribution["reason"], "MISSING_SOURCE_CREDIT")
        self.assertIsNone(attribution["min_tainted_share"])
        self.assertIsNone(attribution["max_tainted_share"])

    def test_alert_after_cashout(self):
        late = [
            (
                dict(e, observed_at="2025-05-08T17:30:00.000000+00:00")
                if e["tx_id"] == "ONWARD-1"
                else e
            )
            for e in self.events
        ]
        new, _ = collect(late, PARTNER, "A", "B", RESPONSE)
        c = next(c for c in discover(late + new, "A")[0] if c["seed"] == "ONWARD-1")
        d = detail(late + new, "A", c)
        self.assertEqual(d["cashouts"][0]["lead_seconds"], -660)

    def test_currency_scope_and_zero(self):
        change = [
            (
                dict(r, currency="USD", receiving_currency="USD")
                if r["tx_id"] == "ONWARD-1"
                else r
            )
            for r in self.events
        ]
        self.assertFalse(any(c["seed"] == "ONWARD-1" for c in discover(change, "A")[0]))
        zeros = [
            dict(r, amount="0") if r["tx_id"] == "ONWARD-1" else r for r in self.events
        ]
        self.assertFalse(any(c["seed"] == "ONWARD-1" for c in discover(zeros, "A")[0]))
