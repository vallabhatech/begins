# Scam-to-Cashout Response Network

**Challenge:** Virtusa Jatayu Season 6 — Use Case 2: Forward Deployed Engineering, Behavioral Fraud Intelligence  
**Status:** Planning and architecture only. No working detector or banking integration is claimed.

## The problem

A person can be deceived into sending money to a recipient account. The recipient may forward the funds through other accounts or withdraw cash before the victim reports the incident. A transaction viewed alone can look ordinary; the sequence and connections can reveal a more urgent pattern.

## The proposed product

A decision-support workbench for fraud investigators that connects suspicious payment and recipient-side activity into an evidence-backed case. It helps investigators review a scam-to-mule-to-cash-out path quickly and test new detection patterns against historical or simulated activity.

It augments existing fraud operations. It does not replace payment systems, guarantee recovery, automatically accuse customers, freeze accounts, or reverse transfers.

## Prototype goals

- Synthetic, reproducible activity across simulated institutions.
- Behavioral, sequence, and entity-link signals for a defined scam-to-cash-out scenario.
- Cases that group related alerts and display evidence and timestamps.
- Human-reviewed dispositions with an audit trail.
- Candidate detection authoring and replay against a separate time window.
- Honest evaluation of detection, false alerts, and event-to-case latency.

Cross-institution visibility and real intervention require authorized data sharing and bank-controlled processes. The local prototype will simulate those boundaries; it will not connect to live accounts.

## Documentation

- [Product brief and scope](docs/PRODUCT_AND_SCOPE.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Data and detection design](docs/DATA_AND_DETECTION.md)
- [Privacy and governance](docs/PRIVACY_AND_GOVERNANCE.md)
- [Evaluation and demo plan](docs/EVALUATION_AND_DEMO.md)
- [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md)

## Local experience target

The intended developer experience is one documented local command to start the application, load a deterministic demo scenario, inspect a case, replay a candidate detector, and reset the data. This is a target, not available yet.

**Core principle:** Connect the money trail. Show the evidence. Help the authorized investigator act in time.
