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
