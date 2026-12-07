# Field research and operational assumptions

## What the public record establishes

RBIH reports 31 banks onboarded to MuleHunter.ai as of September 2026 and three further deployments underway. It describes account-level behavioral scoring, explainability for enhanced due diligence, and a May 2026 memorandum with I4C. RBI's annual report records 26 banks as of March 31. These counts have different dates. SCRN uses these publications as design context. Its connection to a second institution is a manually supplied file. [RBIH October 2026 Patrika](https://rbih-website-assets.s3.ap-south-1.amazonaws.com/resources/rbih-patrika-october.pdf) · [RBI annual report, VI.57](https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1466)

RBIH describes limits on any one institution's view across banks and the bank's ownership of its data and operation of the model. The Ministry of Home Affairs describes CFCFRMS cooperation across law enforcement and financial intermediaries. The precise fields, authority, request routes and response times differ by institution and remain questions for fieldwork. We found insufficient primary evidence for a fixed catalog of 19 model patterns. [RBIH annual report, MuleHunter.ai chapter](https://rbih-website-assets.s3.ap-south-1.amazonaws.com/resources/annual-report-2025-2026.pdf) · [MHA annual report, I4C chapter](https://www.mha.gov.in/sites/default/files/AnnualReport_27122024.pdf)

RBI issued a Commercial Banks KYC amendment on November 27, 2026 covering suspected mule activity, customer safeguards and a uniform SOP. Its stated commencement is July 1, 2027, with earlier adoption at a bank's discretion. SCRN supports evidence review only. The bank retains its decision process and authority. [RBI amendment and commencement clause](https://rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13763)

## Practitioner-validation status

**Status as of December 7, 2026: blocked on access.** No bank fraud-operations or fintech disputes/transaction-monitoring practitioner interview has been conducted for this issue. No participant permission has been requested or granted, and no practitioner paraphrase, agreement, or design decision is recorded. The two target roles below are recruitment targets, not participants.

| Target role | Interview date | Permission to anonymize notes | Approved anonymized paraphrase | Assumption challenged | Accepted design change | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Bank fraud operations investigator / analyst | Not conducted | Not requested; not granted | Not collected | Not assessed with a practitioner | None; current behavior remains a prototype assumption | Blocked: introduction and willing participant needed |
| Fintech disputes / transaction-monitoring analyst | Not conducted | Not requested; not granted | Not collected | Not assessed with a practitioner | None; current behavior remains a prototype assumption | Blocked: introduction and willing participant needed |

Do not replace these entries with inferred, public, or AI-generated interview notes. Once an interview occurs, update the row only after the participant approves the anonymized paraphrase. Keep the participant's identity, employer, customer details, internal rules, and confidential artifacts out of this repository.

## Assumptions under test

| Assumption under test | Practitioner evidence | Current prototype choice (not a validated operating rule) |
| --- | --- | --- |
| The sending bank initially sees its own UPI/IMPS transfer record; a second bank's onward transfer or cash-out is not automatically visible. | Pending bank fraud-operations interview. Exact report fields, provenance, permitted disclosures, request route and response latency are unverified. | Admit a partner row only when that partner is declared as the source and preserve the partner response receipt time. See provisional scenario PCE-01 below. |
| Repeated merchant/clinic settlement sweeps can resemble high pass-through while being legitimate. | Pending fintech disputes/transaction-monitoring interview. No practitioner has agreed that the clinic fixture represents a real settlement pattern. | Keep the recurring clinic fixture as a benign lookalike. Its one-sender daily history should not satisfy the current fan-in rule. See PCE-02 below. |
| Evidence quality and remaining response time affect which cases get scarce review slots. | Pending both interviews. No real triage ranking or first-action preference has been obtained. | Do not tune priority weights from this assumption. Use the 15-slot worksheet in [PRACTITIONER_INTERVIEW_WORKSHEET.md](PRACTITIONER_INTERVIEW_WORKSHEET.md) to collect a blinded ranking and rationale. |

## Provisional counterexamples already represented in synthetic fixtures

These are engineering test cases, **not counterexamples agreed by practitioners**. They are included so that the interview can challenge concrete behavior instead of abstract product claims.

### PCE-01 — Partner disclosure is a separate, delayed observation

- Fixture: `public/examples/home.csv` plus `public/examples/partner.csv`.
- Home-bank view: bank A has its own IMPS onward transfer to bank B. It does not have bank B's ATM row merely because the transfer destination is B.
- Partner view: the one bank-B ATM row is admitted only after an explicit bank-B import. The test response time is 17:44 UTC; the source row's event/observation time is 17:19 UTC.
- Regression contract: before the partner import, the assembled case has no cash-out. After the import, only the disclosed bank-B row is added and its availability is stamped no earlier than the 17:44 response receipt.
- Interview challenge: ask what a real recipient institution is authorized and operationally able to return, through which route, and whether the returned record is complete or only a specific response.

### PCE-02 — Recurring clinic-to-treasury settlement resembles pass-through

- Fixture: eight daily synthetic clinic credits and treasury sweeps in `public/examples/home.csv` (`CL-1` through `CL-8`).
- Fixture behavior: one sender pays the clinic at the same UTC time on successive days; the clinic sends 80% onward six minutes later.
- Regression contract: the current fixed 65% rule may flag the latest sweep, while the behavioral rule does not treat the one-sender repeat as abnormal fan-in (the fixture's fan-in z-score is zero).
- Interview challenge: ask a disputes/monitoring practitioner for an agreed legitimate settlement counterexample, including the schedule, payer pattern, reversal/return behavior if relevant, and which evidence would make it distinguishable. Do not generalize the clinic fixture to all merchants.

## What could not be independently verified

The following remain explicitly unverified: the actual fields and timestamps supplied in a bank's UPI/IMPS complaint intake; whether a bank can request or receive a second institution's transaction, ATM, beneficiary, or account-holder information in this situation; the lawful basis, authority, permitted scope, channel, and service time for such disclosure; real settlement calendars and exceptions for merchants; the ranking used by a live fraud/disputes team; and whether 15 reviews is a representative shift capacity. Public reports establish broad coordination and data-governance context, not these institution-specific details. The repository contains only synthetic fixtures, public documents and engineering assertions—not bank evidence.

## Conduct and record the interviews

Recruit one bank investigator and one fintech payments/disputes analyst. Ask for 15 minutes and permission to summarize answers without attribution. A verified introduction or willing professional contact is required. Use only fictional SCRN cases; do not request customer records, internal thresholds, screenshots, or confidential process documents.

1. A customer reports a UPI/IMPS scam 40 minutes after transfer. What is actually present in the initial report? Which fields are typed by the customer, generated by the payment system, or added by the bank? What is the reliable event time and receipt time?
2. The beneficiary bank may have onward-transfer or ATM activity. What exact response can the home bank request and receive? Which institution owns each field? What is unavailable, redacted, delayed, or not shareable?
3. A clinic and a new collection account both receive money and sweep it out. Which fictional example is a legitimate counterexample? What schedule, payer diversity, reversals, settlement evidence, or other context changes the decision?
4. You have a large queue and 15 reviews for the shift. Rank the 15 blinded case cards in the worksheet, select the first review, and explain what would change the order and what action you could actually take.
5. For each proposed counterexample, state whether it is realistic for your role, what evidence would disprove it, and whether the participant agrees to an anonymized paraphrase being recorded.

For every interview, record role at a broad level, interview date, permission, participant-approved anonymized paraphrase, assumption challenged, concrete counterexample, scenario/fixture change, design decision, and what remains unverifiable. A design change is accepted only after it is tied to the participant-approved evidence and a regression scenario.

Invitation: “I'm Vallabha, a CSE student at CVR in Hyderabad. I'm building an investigator workbench for the Virtusa Jatayu challenge. Could I show you a fictional bank transfer and spend 15 minutes learning where the workflow differs from yours? I'm looking for general operational feedback. There's no need to share any customer or employer records.”

See [the interview and 15-review worksheet](PRACTITIONER_INTERVIEW_WORKSHEET.md) and [the evaluation plan](EVALUATION_AND_DEMO.md).
