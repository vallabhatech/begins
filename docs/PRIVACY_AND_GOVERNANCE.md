# Privacy, Safety, and Governance

## Non-negotiable boundaries

- Prototype uses synthetic data only.
- No live banking, UPI, ATM, payment gateway, or core-system credentials.
- No automatic freeze, rejection, recall, lien, or customer accusation.
- No raw customer data sent to an external LLM.
- No LLM authority over scores, detector decisions, case status, or enforcement.
- No claim that a plotted money path means funds are recoverable.
- No candidate detector becomes active without authorized human review.

## Data minimization

Retain only fields needed for the demo. Mask identifiers in the investigator UI by default. Never include secrets or real personal information in logs, fixtures, screenshots, commits, or recordings.

Any future institutional pilot requires data processing, retention, access, and deployment to be defined with the institution's security, privacy, legal, fraud operations, and model-risk owners before data is used.

## Evidence-grounded explanations

Every explanation refers to stored evidence. Distinguish observed fact, derived signal, hypothesis, and unknown/unavailable data. Generated text, if used, must cite evidence IDs and pass validation. Provide deterministic text when the model is unavailable or unsupported.

## Fairness and false-positive caution

- A large transfer, location, device type, demographic segment, or shared network is not proof of fraud.
- Present factors and counterevidence; avoid stigmatizing labels.
- Measure false alerts and review burden across synthetic scenarios and segments.
- Do not infer protected characteristics or use them as unreviewed features.
- Analysts can dismiss or request information, with rationale recorded.

## Audit and access

Append disposition and detector lifecycle events with actor, timestamp, case/version, and reason. Do not edit past audit entries. Production-grade authentication, authorization, key management, retention, and audit integrity remain future requirements.

## Cross-institution boundaries

The demo may simulate multiple institutions to illustrate a connected path when authorized signals are available. Clearly mark every cross-institution link as simulated. A real system requires a legally authorized sharing mechanism and participating institutions; banks cannot freely inspect each other's accounts.
