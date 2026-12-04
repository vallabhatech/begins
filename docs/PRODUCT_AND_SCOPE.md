# Product Brief and Scope

## Product statement

The Scam-to-Cashout Response Network (SCRN) is a bank-side investigation aid for connecting a suspected scam payment to recipient-side forwarding or cash-out signals. It reduces the time investigators spend assembling fragmented evidence and helps them assess which related activity deserves attention first.

It is not a consumer reimbursement service, law-enforcement system, payment switch, credit decision system, or autonomous enforcement agent.

## Intended users

- Fraud operations analysts reviewing alerts and customer reports.
- Financial crime investigators tracing linked accounts and transfers.
- Risk and detection engineers testing a new typology against prior activity.
- Forward Deployed Engineering practitioners working with the bank to connect data sources and operationalize validated signals.

## User problem

A scam victim authorizes or is deceived into authorizing a transfer. It may look legitimate to a transaction-only rule. The recipient account may be a mule account, receive funds from multiple unrelated senders, rapidly forward funds, or withdraw cash. Investigators need to correlate available signals and decide what action is appropriate through their institution's authorized processes.

## Main workflow

1. Receive an approved transaction, analyst alert, or synthetic incident report.
2. Calculate point-in-time behavioral, sequence, and relationship indicators.
3. Find connected entities and money movement available within the participating data boundary.
4. Assemble or update a case, deduplicate related alerts, order events by time, show evidence provenance, and assign an urgency band.
5. Present evidence, uncertainty, and possible next checks. A person records a disposition and rationale.
6. Allow a confirmed pattern to become a versioned, reviewable candidate detection.
7. Replay the candidate against a separate time window and compare it with the baseline. Promotion is a separate authorized decision.

## Differentiator

The differentiator is the victim-to-recipient-to-cash-out investigation path, coupled with a reviewable detection lifecycle:

event/report → linked evidence → prioritized case → analyst disposition → candidate detection → replay and review

The system must say what it knows, when it knew it, and where a cross-institution link is simulated or unavailable. A graph does not prove funds are recoverable.

## First complete prototype scope

### In scope

- One deeply demonstrated scam-to-mule scenario and at least two variations.
- Simulated institutions and clearly synthetic identifiers.
- Account, transaction, device, IP, beneficiary, and cash-out event relationships.
- Point-in-time behavior features and temporal transaction patterns.
- Explainable alert reasons and case-level evidence.
- Human disposition and append-only audit events.
- Versioned candidate detectors and replay comparison.
- A local dashboard and deterministic demo/reset path.

### Out of scope

- Live banking, UPI, payment-network, ATM, or core-banking integration.
- Real customer data or real account identifiers.
- Automated holds, freezes, recalls, liens, or law-enforcement notifications.
- Guaranteed recovery or prevention claims.
- Production-ready fraud models or compliance certification.
- Unreviewed self-learning or autonomous promotion.
- A universal solution for every scam, bank, or payment rail.

## Product success criteria

A reviewer should be able to answer: Why did this case appear? Which events are connected and what is the evidence source? What was known at each point in time? What can the investigator do in the demo? How would a new detector change case volume and false alerts? Which real-world dependencies are simulated?

## Assumptions to validate

- Sponsor clarifies expected data environment and operational workflow.
- Synthetic data is acceptable for the demo.
- A real pilot would run inside an institution's approved security and governance boundaries.
- Cross-bank signals require authorized sharing; no access is assumed.
