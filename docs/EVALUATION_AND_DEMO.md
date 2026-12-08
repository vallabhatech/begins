# Evaluation and Demo Plan

## Purpose

Evaluate whether the prototype assembles useful evidence-backed cases from simulated scam-to-cash-out activity and whether a candidate detector changes outcomes relative to a stated baseline. Synthetic results demonstrate prototype behavior only; they do not establish real-bank effectiveness.

## Scenarios

1. Victim-to-mule-to-cash-out: first-time or unusual transfer, receipt, then onward movement or cash withdrawal.
2. Benign lookalike: legitimate high-value payment or new device without suspicious connected activity.
3. Shared-entity noise: multiple customers share a benign public IP, merchant, or ATM.
4. Delayed report/feed: incident report arrives after downstream activity.
5. Split and fan-out path: funds divide across synthetic recipients.

The simulator defines scenario truth separately from detector inputs. Record seeds and generator version.

## Practitioner counterexample candidates

The next two cases are **provisional synthetic candidates**, not practitioner-agreed findings. They are regression fixtures for the interview and should remain labelled as such until a participant validates or rejects them. See [field research status](FIELD_RESEARCH.md) and the [interview worksheet](PRACTITIONER_INTERVIEW_WORKSHEET.md).

| Scenario ID | Candidate counterexample | Existing fixture | Current expected behavior | Practitioner status |
| --- | --- | --- | --- | --- |
| PCE-01 | A sending bank cannot see a receiving bank's ATM event until a specific partner response is received. | `public/examples/home.csv` + `public/examples/partner.csv`; backend test `test_practitioner_counterexample_01_partner_disclosure_boundary` | No cash-out before partner import. After bank B supplies its one synthetic row, the case shows that row with availability no earlier than the 17:44 UTC receipt. No claim is made that this is a complete bank-B statement. | Not validated; requires bank fraud-operations interview. |
| PCE-02 | A recurring, legitimate settlement can meet a simple pass-through threshold without abnormal fan-in. | Eight `CL-*-IN/OUT` daily pairs in `public/examples/home.csv`; backend test `test_practitioner_counterexample_02_recurring_clinic_settlement` | The latest 80% sweep can meet V1's 65% threshold; the same one-sender daily pattern has fan-in z-score 0 and does not pass V2. | Synthetic benign ground truth only; requires fintech disputes / monitoring interview. |

Do not promote either row to “agreed” based on the current implementation or the existence of a passing test. A practitioner-approved counterexample must be based on a participant-approved anonymized paraphrase, converted into a fixture, and linked to the regression test.

## Fifteen-review triage exercise

Use the [15-review worksheet](PRACTITIONER_INTERVIEW_WORKSHEET.md#4-fifteen-review-shift-exercise) in a practitioner interview. Present 15 blinded, fictional case cards with the same evidence fields and ask the participant to rank them. Record the first case, the reasons, missing evidence, and what would displace the last selected case. An exercise with 15 cards tests relative preference only; it does not establish the actual distribution of a 500-alert queue or prove that 15 reviews is the real shift capacity. Do not change urgency weights until the ranking and rationale have been reviewed.

## Baselines

- Baseline A: simple transaction-only threshold/static rule.
- Candidate: point-in-time behavioral, sequence, and entity-link signals.
- Optional ablation: remove graph links, behavioral history, or report signal.

Use the same chronological windows and input availability for each comparison.

## Metrics

- Event-to-signal and event-to-case latency, median and p95 under documented local load.
- Scenario-level precision and recall on the synthetic evaluation set.
- False alerts per 1,000 benign events and investigator queue size.
- Time to assemble an evidence-backed case.
- Candidate change: additional known scenarios surfaced, added false alerts, and case-volume change.
- Evidence completeness: share of case reasons with valid evidence references.
- Repeatability: same seed and version produce the same dataset and results.

Do not headline accuracy on imbalanced data. Do not claim money saved/recovered. Mark unmeasured metrics explicitly.

## Demo story (5–7 minutes)

1. Disclose all data is synthetic.
2. Show normal activity and baseline.
3. Replay scam transfer and recipient-side events.
4. Show the timeline and case with supporting signals.
5. Expand the graph to show receiver, onward transfer, and cash-out; label simulated cross-institution data.
6. Distinguish observed, inferred, and unavailable facts; explain that the authorized investigator decides any action.
7. Record disposition and rationale.
8. Create a candidate detector from the reviewed pattern.
9. Replay on a separate later window and compare baseline vs candidate, including added false alerts.
10. Reset and rerun to prove reproducibility.

## Demo reliability

Pin the random seed and fixture version. Provide reset and a pre-generated fallback scenario. Keep model APIs optional; the core story works offline. Ensure displayed metrics come from the evaluation run.
