# Practitioner interview and 15-review worksheet

This worksheet is a collection instrument, not evidence. Complete it only during a real interview with a willing practitioner. Do not fill it with guessed answers, public-report summaries, or synthetic opinions.

## Before the interview

- Target role: bank fraud operations **or** fintech disputes / transaction monitoring.
- Date and duration: record the actual date and duration.
- Permission: explicitly ask whether an anonymized role-level paraphrase may be recorded in this repository. Record yes/no and any limits.
- Scope: use only the fictional SCRN cases. Do not request customer data, case screenshots, internal thresholds, confidential playbooks, or employer-only information.
- Attribution: do not record participant name, employer, contact details, or identifying anecdotes.

Suggested opening: “I'm building a fictional investigator workbench. Could I ask about general workflow and review priorities for 15 minutes? Please don't share customer information, internal thresholds, or confidential employer material. May I record an anonymized paraphrase of your feedback?”

## Interview record

Copy this block once per interview. A “no” or “not known” is a valid response.

| Field | Record |
| --- | --- |
| Practitioner role (broad, non-identifying) | Not collected |
| Interview date / duration | Not conducted |
| Permission to record anonymized paraphrase | Not requested; not granted |
| Paraphrase approved by participant | Not collected |
| Assumption challenged | Not assessed |
| Agreed legitimate counterexample | None collected |
| Scenario / fixture changed | None |
| Design decision and rationale | None accepted |
| Evidence that remains unavailable or unverifiable | Institution-specific workflow not independently verified |

## Interview prompts

### 1. UPI / IMPS complaint intake

A customer reports a transfer scam 40 minutes after payment. Ask the practitioner to separate:
- What the customer supplies (for example, a narrative or reference number).
- What the sending institution can retrieve from its own systems.
- What timestamps mean: payment event, customer report, internal receipt, and later correction.
- Which fields are reliably present versus optional, derived, or absent.

Do not assume every institution's complaint form has the same schema.

### 2. Second-bank visibility and disclosure

Show PCE-01. Ask:
- What can the sending bank infer from its own outgoing transfer, and what remains unknown?
- Which onward-transfer / cash-out details could be requested from the receiving institution, under what authority and channel?
- What does a response actually contain? A transaction row, a bounded statement, a confirmation, or nothing?
- What are the receipt timestamp, provenance, redactions, and expected delay?
- What must the case UI say when a response is incomplete or unavailable?

Do not ask for confidential legal advice or internal escalation contacts. Record only a generalized, participant-approved paraphrase.

### 3. Legitimate settlement counterexample

Show PCE-02. Ask for one agreed legitimate settlement pattern that could resemble rapid pass-through. Capture only a fictional/anonymized pattern:
- Regularity and expected settlement window.
- Payer concentration or diversity.
- Returns, reversals, refunds, fees, or retained-balance behavior relevant to the example.
- Evidence an investigator would need before treating the activity as suspicious.
- Which detector signal should be suppressed, qualified, or left unchanged.

Do not label PCE-02 “practitioner-approved” unless the participant explicitly agrees that it is a valid counterexample.

### 4. Fifteen-review shift exercise

Present 15 fictional, blinded case cards with consistent fields: case alias, alert/report age, latest evidence receipt time, visible cross-bank evidence, cash-out observation (if any), evidence gaps, and uncertainty. Avoid exposing detector labels or urgency recommendations before the participant ranks them.

Ask the practitioner to rank the cards from 1 (review first) to 15 (review last), then mark which 15 would receive attention under a shift with 15 available reviews. Since the exercise contains exactly 15 cards, the ranking tests relative priority; it does **not** estimate performance on a 500-alert production queue. Ask what additional case would displace the last selected case and why.

| Rank | Blinded case alias | Evidence available at review time | Missing / uncertain evidence | First action / reason |
| ---: | --- | --- | --- | --- |
| 1 |  |  |  |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |
| 4 |  |  |  |  |
| 5 |  |  |  |  |
| 6 |  |  |  |  |
| 7 |  |  |  |  |
| 8 |  |  |  |  |
| 9 |  |  |  |  |
| 10 |  |  |  |  |
| 11 |  |  |  |  |
| 12 |  |  |  |  |
| 13 |  |  |  |  |
| 14 |  |  |  |  |
| 15 |  |  |  |  |

## After the interview

1. Read the proposed paraphrase back to the participant and obtain approval for the wording and storage.
2. Update the corresponding row in `docs/FIELD_RESEARCH.md`; preserve the role at a broad level and omit identifying details.
3. Convert one participant-agreed counterexample into a synthetic scenario with an explicit ground-truth label and point-in-time evidence-availability rule.
4. Add a regression test and link its test name in the interview record.
5. Record any design change and why the evidence supports it. If the practitioner does not agree with a proposed counterexample, record that outcome without forcing a change.
6. Keep unresolved institution-specific details in the “could not independently verify” section.
