"""Privacy-preserving, per-transaction benchmark case exports."""

import csv
import math
from pathlib import Path

FIELDS = [
    "dataset",
    "case_type",
    "transaction_id",
    "ground_truth",
    "v1_score",
    "v1_rank",
    "v1_threshold_alert",
    "v2_score",
    "v2_rank",
    "v2_threshold_alert",
    "v1_funding_ratio",
    "v2_history_days",
    "v2_burst_senders",
    "v2_fan_in_z",
    "explanation",
]


def _score(value):
    return format(float(value), ".12g")


def _ratio_from_fixed_score(value):
    """Recover the capped funding ratio from analyze()'s documented score formula."""
    score = float(value)
    return min(1.0, score - (1.0 if score >= 1.0 else 0.0))


def _explanation(v1_alert, v2_alert, ratio, profile):
    if not v1_alert:
        return (
            f"V1 funding ratio {ratio:.4f} is below the 0.65 gate; "
            "V2 is gated by V1 and therefore cannot trigger."
        )
    if v2_alert:
        return (
            f"Both policies triggered: V1 funding ratio {ratio:.4f} met the 0.65 gate "
            "and V2's behavioral condition also passed."
        )
    if not profile:
        return (
            f"V1 funding ratio {ratio:.4f} met the 0.65 gate, but no eligible "
            "historical account profile was available for V2."
        )
    z_score = profile.get("fan_in_z")
    history_days = profile.get("history_days", 0)
    burst = profile.get("burst_senders", 0)
    if z_score is None:
        return (
            f"V1 funding ratio {ratio:.4f} met the 0.65 gate, but V2 had no "
            f"usable fan-in baseline ({history_days} complete history days; "
            f"{burst} burst senders)."
        )
    return (
        f"V1 funding ratio {ratio:.4f} met the 0.65 gate; V2 did not trigger because "
        f"fan-in z-score {float(z_score):.4f} did not exceed 3.0 "
        f"({history_days} complete history days; {burst} burst senders)."
    )


def _row(
    dataset,
    case_type,
    tx_id,
    label,
    scores,
    ranks,
    v1_alert,
    v2_alert,
    profile=None,
    explanation=None,
):
    ratio = _ratio_from_fixed_score(scores[tx_id][0])
    profile = profile or {}
    return {
        "dataset": dataset,
        "case_type": case_type,
        "transaction_id": tx_id,
        "ground_truth": "illicit" if label == 1 else "licit",
        "v1_score": _score(scores[tx_id][0]),
        "v1_rank": int(ranks["fixed"][tx_id]),
        "v1_threshold_alert": str(bool(v1_alert)).lower(),
        "v2_score": _score(scores[tx_id][1]),
        "v2_rank": int(ranks["behavioral"][tx_id]),
        "v2_threshold_alert": str(bool(v2_alert)).lower(),
        "v1_funding_ratio": format(ratio, ".8g"),
        "v2_history_days": profile.get("history_days", ""),
        "v2_burst_senders": profile.get("burst_senders", ""),
        "v2_fan_in_z": (
            "" if profile.get("fan_in_z") is None else format(float(profile["fan_in_z"]), ".8g")
        ),
        "explanation": explanation or _explanation(v1_alert, v2_alert, ratio, profile),
    }


def write_rows(path, rows, append=False):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    has_header = append and path.exists() and path.stat().st_size > 0
    with path.open("a" if has_header else "w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
        if not has_header:
            writer.writeheader()
        writer.writerows(rows)


def write_short_window_cases(path, ids, truth, scores, ranks, alerts):
    """Export short-window missed positive debits and the two published V1 false alerts."""
    fixed_alerts = {a["seed"] for a in alerts if a["fixed"]}
    behavioral_alerts = {a["seed"] for a in alerts if a["behavioral"]}
    budget = math.ceil(len(ids) * 0.05)
    ranked_ids = sorted(ids, key=lambda tx_id: (ranks["fixed"][tx_id], tx_id))

    rows = []
    for tx_id in sorted(
        (candidate for candidate in ids if truth[candidate] == 1),
        key=lambda candidate: (ranks["fixed"][candidate], candidate),
    ):
        v1 = tx_id in fixed_alerts
        v2 = tx_id in behavioral_alerts
        rows.append(
            _row(
                "ibm_short_window",
                "labeled_debit" if v1 or v2 else "missed_debit",
                tx_id,
                truth[tx_id],
                scores,
                ranks,
                v1,
                v2,
            )
        )

    false_alerts = [
        tx_id
        for tx_id in ranked_ids
        if truth[tx_id] == 0
        and ranks["fixed"][tx_id] <= budget
        and tx_id in fixed_alerts
    ][:2]
    if len(false_alerts) != 2:
        raise ValueError(
            "Expected two V1 false-alert examples among the top 5% IBM short-window reviews"
        )
    for tx_id in false_alerts:
        rows.append(
            _row(
                "ibm_short_window",
                "false_alert_example",
                tx_id,
                truth[tx_id],
                scores,
                ranks,
                True,
                tx_id in behavioral_alerts,
                explanation=(
                    "V1 threshold fired on a licit-labeled debit selected within the "
                    "5% review budget; this is a false alert under the supplied label."
                ),
            )
        )
    write_rows(path, rows)
    return {
        "labeled_debits": sum(truth[tx_id] == 1 for tx_id in ids),
        "missed_debits": sum(
            truth[row["transaction_id"]] == 1 and row["case_type"] == "missed_debit"
            for row in rows
        ),
        "false_alert_examples": len(false_alerts),
    }


def write_bank_history_cases(path, ids, truth, scores, ranks, alerts):
    """Export every labeled bank-070 test debit and explain each policy outcome."""
    fixed_alerts = {a["seed"]: a for a in alerts if a["fixed"]}
    behavioral_alerts = {a["seed"] for a in alerts if a["behavioral"]}
    rows = []
    positive_ids = sorted(
        (tx_id for tx_id in ids if truth[tx_id] == 1),
        key=lambda tx_id: (ranks["fixed"][tx_id], tx_id),
    )
    for tx_id in positive_ids:
        fixed = fixed_alerts.get(tx_id)
        v1 = fixed is not None
        v2 = tx_id in behavioral_alerts
        rows.append(
            _row(
                "ibm_bank_070_multi_day",
                "labeled_debit" if v1 or v2 else "missed_debit",
                tx_id,
                truth[tx_id],
                scores,
                ranks,
                v1,
                v2,
                profile=fixed.get("profile") if fixed else None,
            )
        )
    write_rows(path, rows, append=True)
    return {
        "labeled_debits": len(positive_ids),
        "v1_caught_labeled_debits": sum(tx_id in fixed_alerts for tx_id in positive_ids),
        "v2_caught_labeled_debits": sum(tx_id in behavioral_alerts for tx_id in positive_ids),
    }
