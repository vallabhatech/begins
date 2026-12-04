# Data and Detection Design

## Synthetic data first

Initial examples must be synthetic and clearly labeled. Do not place real account numbers, names, phone numbers, addresses, credentials, or transaction exports in the repository. Use generated identifiers such as acct_demo_001. The simulator produces event records and a separate ground-truth file; detection services must not import or query ground truth.

## Core entities

- Institution: simulated source boundary.
- Customer: synthetic ID, segment, home region, and account opening time.
- Account: customer relationship, institution, account type, and status.
- Device/IP: synthetic identifiers and first/last observed times; shared-use flags are descriptive, not proof.
- Counterparty: merchant or beneficiary account.
- Transaction: sender, receiver, amount, currency, event time, channel, institution, and source event ID.
- Cash-out event: simulated ATM/cash withdrawal, location, amount, and observed time.
- Incident report: report time, channel, reporter role, linked events, and source confidence.
- Entity link: typed edge with evidence, first-seen time, valid-time range, and source.
- Alert signal: detector/version, feature values, evidence references, and creation time.
- Case: grouped signals, priority band, status, and linked evidence.
- Disposition/audit event: actor, action, reason, timestamp, and affected case/version.
- Typology candidate: versioned declarative rule, owner/reviewer, replay window, metrics, and status.

## Event contract draft

Each normalized event includes: event_id for idempotency; institution_id; event_type; event_time; observed_at; schema_version; typed entity references; validated event-specific attributes; source; and provenance.

Amounts use integer minor currency units, never floating-point money. Store timestamps in UTC and display in the selected local timezone.

## Candidate detection signals

Signals are evidence, not verdicts. Examples:

- New beneficiary relative to observed account history.
- Amount or frequency deviation from a point-in-time baseline.
- Multiple incoming senders to one recipient in a short window.
- Rapid onward movement after receipt.
- Cash-out soon after receipt, where available.
- New device/IP or location change, interpreted with context.
- Link to previously confirmed suspicious activity, with hub and shared-network cautions.
- Reported scam incident linked to a transaction.

Each signal carries a stable code, plain-language label, feature value, comparison window, evidence IDs, confidence/limitations, and detector version. No single signal—including a high amount—is proof.

## Case formation

Group signals when they share a meaningful entity or transaction path within a configured time window. Avoid merging everyone who shares a public IP, merchant, ATM, or other high-degree entity. Case priority must be reproducible from documented factors and must not be called a probability unless calibrated and validated.

## Point-in-time and leakage rules

- A feature at time t uses only information observed by the allowed cutoff.
- Preserve event time and observed time to model delayed reports/feeds.
- Exclude ground-truth labels, future dispositions, and future links from detection inputs.
- Split evaluation chronologically; report account overlap that could inflate results.
- Test that a later event cannot change an earlier event's score retroactively.
- Keep scenario labels in evaluation-only storage.

## Candidate typology representation

Use a constrained, versioned declarative format, not executable user-supplied code. A candidate states required observable signals and windows, exclusions and benign lookalikes, priority contribution, evidence needed to explain a match, owner/rationale/review state, replay window/results, and promotion/rollback history.

Promotion is human-controlled. Shadow-mode candidates cannot trigger external enforcement.
