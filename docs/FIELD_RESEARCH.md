# Field research and operational assumptions

## What the public record establishes

RBIH reports 31 banks onboarded to MuleHunter.ai as of September 2026 and three further deployments underway. It describes account-level behavioral scoring, explainability for enhanced due diligence, and a May 2026 memorandum with I4C. RBI's annual report records 26 banks as of March 31. These counts have different dates. SCRN uses these publications as design context. Its connection to a second institution is a manually supplied file. [RBIH October 2026 Patrika](https://rbih-website-assets.s3.ap-south-1.amazonaws.com/resources/rbih-patrika-october.pdf) · [RBI annual report, VI.57](https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1466)

RBIH describes limits on any one institution's view across banks and the bank's ownership of its data and operation of the model. The Ministry of Home Affairs describes CFCFRMS cooperation across law enforcement and financial intermediaries. The precise fields, authority, request routes and response times differ by institution and remain questions for fieldwork. We found insufficient primary evidence for a fixed catalog of 19 model patterns. [RBIH annual report, MuleHunter.ai chapter](https://rbih-website-assets.s3.ap-south-1.amazonaws.com/resources/annual-report-2025-2026.pdf) · [MHA annual report, I4C chapter](https://www.mha.gov.in/sites/default/files/AnnualReport_27122024.pdf)

RBI issued a Commercial Banks KYC amendment on November 27, 2026 covering suspected mule activity, customer safeguards and a uniform SOP. Its stated commencement is July 1, 2027, with earlier adoption at a bank’s discretion. SCRN supports evidence review only. The bank retains its decision process and authority. [RBI amendment and commencement clause](https://rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13763)

## Assumption → practitioner reality → architectural change

| Assumption under test | Practitioner evidence | Implemented choice / decision after interview |
| --- | --- | --- |
| The sending bank initially knows the rail destination and its own side of the transfer. | Pending interview 1 with bank fraud operations. | Admit only records with the declared source bank at an endpoint. Stamp partner evidence with the latest of source observation and response receipt. Confirm which fields can actually be disclosed. |
| Repeated merchant sweeps offer a counterexample to a velocity alert. | Pending interview 2 with payments/disputes operations. | Compare today's sender count to that same trailing half-hour on prior days. Validate whether merchant calendars, reversals or settlement schedules are needed. |
| Evidence quality and remaining response time affect which cases get scarce review slots. | Pending both interviews. | Show evidence IDs and receipt time, evaluate fixed review budgets. Ask each reviewer to rank five blinded trails and record the reason for the first choice. |

## Conduct the two interviews

Recruit one bank investigator and one fintech payments/disputes analyst. Ask for 15 minutes and permission to summarize their answers without attribution. A verified introduction or professional contact is needed. No interviews or quotations have been recorded.

1. A customer reports a UPI/IMPS scam 40 minutes after transfer. Walk through the first two screens. Which field is visible immediately, which arrives from a partner, and what proves when it arrived?
2. A clinic and a new collection account both receive money and sweep it out. Which observation changes your decision? Ask for an invented counterexample and show the two SCRN replays.
3. You have 500 alerts and 15 reviews. Pick the first case, explain what could change your choice and identify an action you could actually take.
4. Record participant role, interview date, paraphrase approved by the participant, contradicted assumption, change ticket, and a regression example. Avoid customer identifiers, transaction exports or internal rule thresholds.

Invitation: “I'm Vallabha, a CSE student at CVR in Hyderabad. I'm building an investigator workbench for the Virtusa Jatayu challenge. Could I show you a fictional bank transfer and spend 15 minutes learning where the workflow differs from yours? I'm looking for general operational feedback. There's no need to share any customer or employer records.”
