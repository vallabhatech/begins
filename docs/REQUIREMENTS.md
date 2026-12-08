# SCRN requirements and verifiable exit criteria

**Status:** prototype requirements baseline  
**Reviewed:** 2026-12-08  
**Scope source:** Virtusa Jatayu Season 6, Use Case 2 — Forward Deployed Engineering / Behavioral Fraud Intelligence, as identified in the repository README and issue #3.

This is a testable project interpretation of the challenge wording and implemented SCRN workflow. It is not a bank integration contract, regulatory interpretation, or production service-level agreement. The full sponsor brief and any bank-specific interface contract are not checked into this repository.

## 1. Scope and status vocabulary

The workflow is mapped into six stages: **data arrival**, **bank visibility**, **case discovery**, **investigator decisions**, **feedback**, and **audit**.

Status labels:
- **Implemented — prototype:** behavior exists in code/tests; this does not validate it for a live bank.
- **Simulated:** represented by deterministic fixtures or demo state.
- **External dependency:** requires an institution, approved source, authority, practitioner, or environment not supplied by this repository.
- **Gap:** the implementation does not yet meet the stated trust or operational property.

There are two distinct application paths. The five-scenario workbench uses a typed Case model and seeded synthetic data, with disposition, candidate, replay, and audit flows. The ledger discovery desk accepts CSV and derives cases from imported ledger rows. These paths do **not** share one persisted case model or one end-to-end workflow. Requirements identify the applicable path; a capability in one path must not be assumed to exist in the other.

## 2. Functional requirements

### DAT-001 — Accept and normalize supported transaction files
**Requirement:** accept either the canonical CSV schema (tx_id, event_time, observed_at, from_bank, from_account, to_bank, to_account, amount, currency, payment_rail, channel) or the recognized original HI-Small/IBM header. Preserve sender/receiver amounts and currencies where supplied.
- **Normal:** supported UTF-8 CSV is parsed; timestamps normalize to UTC; amounts remain decimal strings; rows carry the declared source bank.
- **Failure:** unsupported/duplicate headers, malformed rows, missing fields, invalid dates, or invalid amounts fail with a row-aware error; API maps validation errors to HTTP 422.
- **Exit:** canonical and IBM fixtures parse; IBM outcome labels do not reach detection; malformed inputs fail deterministically.
- **Status:** Implemented — prototype.
- **Evidence:** [ledger normalizer](../backend/services/ledger.py), [discovery tests](../backend/test_discovery.py), [intake route](../backend/ledger_api.py).

### DAT-002 — Enforce bounded, idempotent imports
**Requirement:** reject unsupported volume and conflicting transaction identities without silently mutating existing ledger events.
- **Normal:** identical transaction IDs/payloads count as duplicates; a retry does not append the same event twice. Limits are 10,000 parsed rows and 8 MB per request.
- **Failure:** conflicting immutable fields under an existing ID fail; rows not involving the declared source are counted out of scope; oversized requests return HTTP 413.
- **Exit:** repeat import returns duplicate counts; a changed amount for an existing ID raises a conflict; API size and row limits are enforced.
- **Status:** Implemented — prototype.
- **Evidence:** [parser](../backend/services/ledger.py), [source filtering/conflicts](../backend/services/discovery.py), [API limits](../backend/ledger_api.py), [idempotency tests](../backend/test_discovery.py).

### VIS-001 — Enforce home-bank and partner-source boundaries
**Requirement:** scope discovery to one declared home institution. Another institution's data enters only through a separately declared partner-source import; a destination-bank identifier alone does not expose the partner's events.
- **Normal:** import home-bank rows into its workspace; import partner rows with that partner as the declared source; verify the source is an endpoint in each row.
- **Failure:** a partner event absent from the home file remains unavailable; rows not involving the declared source are out of scope; invalid/conflicting rows are rejected.
- **Exit:** before partner import, the case has no partner ATM row; after explicit import, only the supplied partner row appears.
- **Status:** Implemented — prototype for file boundaries; External dependency for real inter-bank access and lawful disclosure.
- **Evidence:** [source-scoped import](../backend/services/discovery.py), [PCE-01 test](../backend/test_discovery.py), [field-research limitations](FIELD_RESEARCH.md), [privacy boundary](PRIVACY_AND_GOVERNANCE.md).

### VIS-002 — Preserve event, observation, receipt, and link times
**Requirement:** distinguish when an event occurred from when a source and the home workspace could observe it. A historical event disclosed later must not appear in an earlier replay state.
- **Normal:** event_time is occurrence time; source_observed_at is source observation; observed_at is effective home-workspace availability; linked_at is when the complete path made the row visible.
- **Failure:** naive timestamps, receipt-before-event, or a replay cutoff before partner receipt must not create earlier evidence availability.
- **Exit:** for the synthetic partner event at 17:19 UTC received at 17:44 UTC, it is absent before 17:44 and becomes visible no earlier than receipt; a late bridge cannot expose a downstream row before bridge receipt.
- **Status:** Implemented — prototype.
- **Evidence:** [normalization/receipt](../backend/services/ledger.py), [availability propagation](../backend/services/discovery.py), [PCE-01 and late-bridge tests](../backend/test_discovery.py), [ledger architecture](LEDGER_ARCHITECTURE.md).

### DISC-001 — Discover explainable, point-in-time candidates
**Requirement:** calculate signals only from data available at the decision cutoff; retain the triggering debit and evidence transaction IDs. A signal is a review lead, not a fraud finding.
- **Normal:** the current ledger prototype uses a fixed 65% pass-through threshold; its behavioral indicator additionally requires fan-in more than three standard deviations above the same UTC window on prior days, with at least three complete history days and a one-sender standard-deviation floor.
- **Failure:** equal-receipt batches have no invented intra-batch order; future/unreceived data and evaluation labels do not enter a prior decision; cold-start history does not fabricate a behavioral score.
- **Exit:** tests verify stable ordering, strict receipt-time cutoffs, history requirements, and the synthetic clinic counterexample (fixed threshold may trigger while behavioral fan-in does not).
- **Status:** Implemented — prototype; thresholds are heuristics, not calibrated or practitioner-approved policy.
- **Evidence:** [detector/profile implementation](../backend/services/case_assembler.py), [discovery tests](../backend/test_discovery.py), [threshold design](LEDGER_ARCHITECTURE.md), [evaluation limits](EVALUATION_AND_DEMO.md).

### DISC-002 — Assemble time-respecting cases with evidence provenance
**Requirement:** anchor a case to its triggering debit, include trigger evidence, and assemble only time-respecting paths within a bounded event-time horizon. Keep external institutions and cash-out observations identifiable.
- **Normal:** case detail includes trigger/evidence, available linked events, external banks, attribution bounds, and cash-out observations. Default horizon is 24 hours; route accepts 1–168 hours.
- **Failure:** unknown case returns HTTP 404; invalid horizon returns HTTP 422; an unavailable bridge is not assumed to connect events.
- **Exit:** evidence IDs and source institution/time provenance are preserved; every linked edge exposes its earliest path-availability time and deterministic transaction-ID path; the response reports terminal disclosed-trail boundaries; tests cover late bridges, row reorder, equal receipt/event times, prior debits, mixed currencies, and uncomputable bounds.
- **Status:** Implemented — prototype.
- **Evidence:** [case detail](../backend/services/discovery.py), [time-respecting traversal](../backend/services/case_assembler.py), [discovery API](../backend/ledger_api.py), [discovery tests](../backend/test_discovery.py).

### INV-001 — Present a reviewable queue and evidence detail
**Requirement:** let an investigator locate a case, inspect entities/evidence, distinguish observed facts from derived signals/hypotheses/unavailable data, and understand why priority was assigned.
- **Normal:** the seeded workbench provides search/filters, evidence records, signals, linked entities, and replay; the ledger desk separately lists cases derived from CSV.
- **Failure:** queue/detail errors are shown as unavailable/error states; missing evidence is not described as a negative finding.
- **Exit:** seeded cases open and evidence references resolve; ledger replay respects partner availability.
- **Status:** Simulated for the five-scenario workbench; Implemented — prototype for ledger queue/detail. There is no unified queue across both stores.
- **Evidence:** [queue UI](../src/components/CaseQueuePage.tsx), [case detail UI](../src/components/CaseDetailPage.tsx), [typed evidence model](../src/types/scrn.ts), [ledger API](../backend/ledger_api.py), [browser check](../backend/check_browser.py).

### INV-002 — Require a human disposition and rationale
**Requirement:** require an explicit supported disposition and rationale. A reviewer choice must never be represented as a payment-system action.
- **Normal:** seeded workbench accepts Confirm, Escalate, Dismiss, or Need more information; it updates demo case status and records actor, time, action, rationale, and case ID.
- **Failure:** missing action or rationale shorter than eight trimmed characters is rejected; missing case produces an error. No disposition holds, freezes, recalls, rejects, or recovers a payment.
- **Exit:** invalid input is rejected; valid input updates the demo case and creates a matching audit event; no payment action occurs.
- **Status:** Simulated. UI actor is Demo Analyst; no production identity/RBAC exists. Ledger discovery detail does not expose this decision workflow.
- **Evidence:** [disposition validation](../src/utils/scrnLogic.ts), [decision UI](../src/components/CaseDetailPage.tsx), [workbench audit writes](../src/services/workbench.ts), [API dispatcher](../backend/app.py), [product boundary](PRODUCT_AND_SCOPE.md).

### FBK-001 — Manage detector candidates as reviewed drafts
**Requirement:** a pattern derived from a case remains a versioned candidate until a human reviewer supplies required evidence and rationale.
- **Normal:** create/revise structured candidates and transition them through supported demo states. Submission checks title, condition, time window, evidence requirement, reviewer, and rationale.
- **Failure:** incomplete submission is rejected; only Draft/In Review candidates can be edited directly; no transition activates a live bank detector.
- **Exit:** missing conditions/evidence/reviewer/rationale fail validation; accepted transitions add version history and a demo audit event.
- **Status:** Simulated; Approved (Demo Only) and Shadow Mode are demo states, not production promotion.
- **Evidence:** [candidate validation](../src/utils/scrnLogic.ts), [candidate lifecycle](../src/services/workbench.ts), [candidate types](../src/types/scrn.ts), [governance](PRIVACY_AND_GOVERNANCE.md).

### FBK-002 — Compare candidates on reproducible synthetic replay
**Requirement:** compare a candidate with a named baseline on the same declared evaluation window; report false-alert/evidence-support metrics and retain replay configuration.
- **Normal:** replay selected baseline/candidate against one fixed synthetic window; record scenario counts, queue size, false alerts, evidence completeness, and notes.
- **Failure:** invalid candidate/baseline/window selection is rejected; results are not described as live-bank performance or proof of prevention/recovery.
- **Exit:** replay records both metric sets, window and detector versions, and a fixture-derived label.
- **Status:** Simulated. Workbench replay uses mockScenarios; it is not the Python benchmark runner or an arbitrary ledger-import replay.
- **Evidence:** [replay UI](../src/components/ReplayEvaluationPage.tsx), [fixture metric logic](../src/utils/scrnLogic.ts), [workbench replay](../src/services/workbench.ts), [evaluation plan](EVALUATION_AND_DEMO.md), [benchmark suite](../experiments/README.md).

### AUD-001 — Preserve imported ledger facts and import receipts
**Requirement:** ledger facts are append-only per workspace; a receipt records accepted/out-of-scope/duplicate counts and partner receipt context.
- **Normal:** successful import stores events and, when new rows exist, a receipt in the same database transaction; database triggers reject UPDATE/DELETE on ledger event rows.
- **Failure:** invalid import or transaction failure does not partially commit; duplicate-only retry does not append ledger rows or a new receipt.
- **Exit:** event mutation is rejected at database level; accepted rows and receipt commit together; identical retry is idempotent.
- **Status:** Implemented — prototype for ledger rows and import receipts.
- **Evidence:** [ledger schema/routes](../backend/ledger_api.py), [transaction boundary](../backend/app.py), [ledger tests](../backend/test_discovery.py).

### AUD-002 — Record workflow activity without overstating audit integrity
**Requirement:** demo dispositions, candidate transitions, simulator actions, and replay runs include actor label, timestamp, target, action, and rationale where applicable. State the integrity guarantees of each store.
- **Normal:** workbench appends structured demo audit events to browser/local database state.
- **Failure:** validation/persistence errors surface; failed action is not reported as saved.
- **Exit:** supported demo actions have corresponding events and docs state the integrity limits.
- **Status:** Partial / Gap. Workbench persistence rewrites the records state; audit entries have no immutable audit-table trigger or hash chain. The ledger audit table holds import receipts, not human case decisions. Neither is a tamper-evident production audit.
- **Evidence:** [workbench audit](../src/services/workbench.ts), [state persistence](../backend/app.py), [ledger import audit](../backend/ledger_api.py), [governance](PRIVACY_AND_GOVERNANCE.md).

## 3. Non-functional and operational requirements

### NFR-001 — Synthetic-data and privacy boundary
- **Normal:** run committed fictional fixtures; do not commit customer data, credentials, or bank exports.
- **Failure:** stop/remove data whose source or authority cannot be established. Before a pilot, institutional owners approve purpose, legal basis, fields, access, retention, deployment, and deletion.
- **Exit:** repository/demo data is synthetic; any future institutional dataset has separate documented approval and processing boundary.
- **Status:** project policy implemented; institutional approval is an External dependency.
- **Evidence:** [privacy](PRIVACY_AND_GOVERNANCE.md), [synthetic fixture](../public/examples/home.csv), [operations guide](OPERATIONS_GUIDE.md).

### NFR-002 — Reproducibility and point-in-time correctness
- **Normal:** same fixture/version produces the same ordering and availability; run benchmark reproduction against pinned original input hashes.
- **Failure:** missing/mismatched inputs fail rather than silently substituting data; late partner rows remain unavailable before receipt.
- **Exit:** automated tests cover temporal behavior and benchmark runner verifies source hashes.
- **Status:** Implemented — prototype; full benchmark reproduction depends on original downloads.
- **Evidence:** [ledger tests](../backend/test_discovery.py), [benchmark runner](../experiments/reproduce.py), [experiment guide](../experiments/README.md), [PR #13](https://github.com/vallabhatech/begins/pull/13).

### NFR-003 — Performance, capacity, and availability
- **Normal:** record latency/resource measurements with environment, workload, and sample size.
- **Failure:** do not extrapolate a laptop measurement into a bank SLA or treat the 15-card interview exercise as validated shift capacity.
- **Exit:** before a pilot, institution agrees measured event-to-case latency, sustained volume, concurrency, availability, and review capacity.
- **Status:** Gap — production targets and representative load tests are not agreed/measured.
- **Evidence:** [README measurement caveats](../README.md), [ledger scale limits](LEDGER_ARCHITECTURE.md), [15-review worksheet](PRACTITIONER_INTERVIEW_WORKSHEET.md).

### NFR-004 — Authentication, authorization, and deployment security
- **Normal:** current local Compose service is for one trusted operator; public CSV intake processes files in the visitor's browser.
- **Failure:** do not expose the local prototype as a multi-tenant bank service; a supplied source string is not authenticated institutional identity.
- **Exit:** before shared deployment, authenticate users and source institutions, authorize each workspace/action, protect data in transit/at rest, manage secrets, and audit access.
- **Status:** Gap — current service has no user authentication/role enforcement and trusts declared home/source values.
- **Evidence:** [FastAPI app](../backend/app.py), [Compose](../compose.yaml), [operations trust boundaries](OPERATIONS_GUIDE.md), [privacy](PRIVACY_AND_GOVERNANCE.md).

### NFR-005 — Backup, restore, retention, and deletion
- **Normal:** local operator may retain the Compose volume and use documented manual backup/restore procedure.
- **Failure:** do not claim tested disaster recovery, RPO/RTO, or compliant retention merely because a volume/runbook exists.
- **Exit:** define retention/deletion and complete a verified backup/restore drill proving case, import, and audit consistency before pilot reliance.
- **Status:** Gap — procedures are documented; automated backup and verified restore drill are not evidenced.
- **Evidence:** [operations recovery guide](OPERATIONS_GUIDE.md), [Compose volume](../compose.yaml).

## 4. Specification-to-code review: contradictions and gaps

| ID | Narrative/specification claim | Observed implementation | Required resolution |
|---|---|---|---|
| GAP-01 | One path from data arrival to human decision. | Seeded workbench uses typed cases and /api/workbench/{operation}; CSV discovery uses ledger_events, discovered_cases, and /api/ingest + /api/discovery. Stores are not joined. | Keep paths separate; define a shared case/evidence contract before integration. |
| GAP-02 | Architecture prose says audit entries are append-only. | Ledger event rows have database immutability triggers; workbench audit is in replaceable records state. Ledger audit stores import receipts only. No tamper-evident human-action log exists. | Do not claim immutable/hash-chained audit. Design an authenticated append-only audit store before pilot. |
| GAP-03 | Workbench has disposition, candidate, and replay workflows. | These operate on five seeded scenarios; ledger case detail has no equivalent lifecycle. | Do not imply CSV-discovered cases participate in the workbench feedback loop. |
| GAP-04 | Partner-bank visibility sounds like operational data sharing. | Partner file/source is operator-supplied; no connector, source attestation, authority check, or response protocol exists. | Treat as synthetic boundary; validate authority, payload, identity, route, and response time with institutions. |
| GAP-05 | Priority could be read as production ranking or a 15-review policy. | Seeded priorities are fixed fixture values; ledger order is a computed score; neither is practitioner-validated. | Label as triage aids; do not tune until field evidence exists. |
| GAP-06 | Architecture proposal lists stack components. | Running stack is React/TypeScript/Vite plus FastAPI and a Node worker. ARCHITECTURE.md calls NetworkX and other items proposals, not existing dependencies. | Treat architecture stack as proposed; use package/requirements/CI as dependency inventory. |
| GAP-07 | Issue #2 is closed as completed. | Merged [PR #14](https://github.com/vallabhatech/begins/pull/14) and [field research](FIELD_RESEARCH.md) say interviews were not conducted and permission/paraphrases were not collected. Remaining work is [issue #15](https://github.com/vallabhatech/begins/issues/15). | Keep practitioner validation outstanding regardless of issue state. |
| GAP-08 | “Response network” might imply payment action/recovery. | No payment switch, hold/freeze/recall integration, partner command channel, or recovery proof exists. | Retain the no-enforcement boundary in demos and external claims. |

## 5. Domain glossary

| Term | Meaning |
|---|---|
| SCRN | Scam-to-Cashout Response Network; this repository's prototype investigation aid. |
| FDE | Forward Deployed Engineering: adapting and validating a solution with the target institution's real data, workflow, and operating constraints. No approved bank deployment exists here. |
| Home institution | Institution whose ledger workspace is under investigation; currently a declared scope, not an authenticated tenant. |
| Partner/source institution | Another institution that supplies a separate explicitly imported dataset. |
| Event time | When the underlying transaction/cash-out occurred. |
| Source observation time | When the source says it observed the record. |
| Effective observation/receipt time | When the home workspace can first use the record. |
| Linked-at time | Earliest time the complete evidence path is available in the case. |
| Fan-in | Number of distinct senders to an account in a defined window. |
| Pass-through ratio | Onward amount relative to eligible incoming value in a window; a signal, not proof of taint. |
| Discovery candidate | Review item anchored to a triggering event and evidence; not a confirmed fraud determination. |
| Disposition | Human demo decision: Confirm, Escalate, Dismiss, or Need more information. |
| Typology candidate | Versioned human-reviewable proposed detection pattern. |
| Shadow mode | Evaluate a candidate without changing live decisions or executing enforcement. |
| Audit event | Record of an import or demo action; integrity depends on its store. |
| PCE-01 / PCE-02 | Provisional synthetic partner-disclosure and recurring-settlement examples; not practitioner-approved findings. |

## 6. Assumptions and external dependencies

| ID | Assumption/dependency | Current treatment | Exit owner |
|---|---|---|---|
| ASM-01 | Synthetic data is acceptable for the proof of concept. | All committed transaction/case fixtures are fictional. | Sponsor confirms demo-data expectations. |
| ASM-02 | Partner response can be supplied through an approved mechanism. | Demonstrated only by manual partner CSV. | Institutions identify authority, payload, provenance, route, and service time. |
| ASM-03 | Canonical CSV maps to actual UPI/IMPS reports. | Prototype adapter; real complaint fields unknown. | Bank fraud-operations practitioner and integration owner validate mapping. |
| ASM-04 | 65% pass-through and fan-in z-score >3 are useful indicators. | Transparent prototype heuristics. | Detection owner validates on approved data and counterexamples. |
| ASM-05 | 15 reviews is a useful capacity assumption. | Interview exercise only. | Practitioners validate ranking and actual review capacity. |
| ASM-06 | One trusted operator can use local Compose. | No user RBAC/authentication. | Security owner designs authenticated tenancy before shared use. |
| ASM-07 | Sources provide reliable event/receipt timestamps. | Canonical parser requires offsets; IBM adapter defaults observation to event time. | Source owner validates timestamp semantics per feed. |
| ASM-08 | Workbench and ledger paths can converge. | Separate bounded paths today. | Architecture owner defines common case/evidence contract and migration. |

**Practitioner evidence status:** as of **December 7, 2026**, neither target interview has been conducted, permission has not been granted, and no participant-approved paraphrase/counterexample exists. PCE-01/PCE-02 tests verify code behavior only. Track remaining work in [issue #15](https://github.com/vallabhatech/begins/issues/15) and use the [interview worksheet](PRACTITIONER_INTERVIEW_WORKSHEET.md). Closing issue #2 does not change the evidence status.

## 7. Source register and dates

These sources establish context; they do not prove that a particular bank can disclose a specific field or meet a specific response time.

| Source | Publication/reference date | Use and limitation |
|---|---|---|
| Repository [README](../README.md) | Snapshot reviewed 2026-12-08 | Identifies Virtusa Jatayu Season 6 Use Case 2 framing and demo boundary; full sponsor brief is not committed. |
| RBIH, *Patrika*, October 2026 | October 2026; adoption figures stated as of September 2026 | MuleHunter.ai deployment context, not a SCRN interface specification. [Source](https://rbih-website-assets.s3.ap-south-1.amazonaws.com/resources/rbih-patrika-october.pdf) |
| RBI, *Annual Report 2025–26* | Financial year ended March 31, 2026 | MuleHunter.ai context; count has a different snapshot date from RBIH's later publication. [Source](https://www.rbi.org.in/Scripts/AnnualReportPublications.aspx?Id=1466) |
| Ministry of Home Affairs, *Annual Report 2024* | 2024 report | I4C/CFCFRMS coordination context; not a bank-to-bank data contract. [Source](https://www.mha.gov.in/sites/default/files/AnnualReport_27122024.pdf) |
| RBI, Commercial Banks KYC amendment | Issued November 27, 2026; stated commencement July 1, 2027, earlier adoption at a bank's discretion | Date/description reproduced from the field-research register; SCRN is not a compliance system. [Source](https://rbi.org.in/Scripts/BS_CircularIndexDisplay.aspx?Id=13763) |
| Repository code and tests | Main commit 99832434520e5e0ff6a39535b1964bcb3e554551, 2026-12-08 | Primary evidence for current behavior; linked per requirement. |

## 8. Architecture decision records

Trust-affecting choices are recorded in [the ADR index](decisions/README.md):
- [ADR-0001: synthetic data and no live-bank connectivity](decisions/ADR-0001-synthetic-data-no-live-bank-connectivity.md)
- [ADR-0002: temporal provenance and explicit partner visibility](decisions/ADR-0002-temporal-provenance-and-partner-visibility.md)
- [ADR-0003: human authority and shadow-only feedback](decisions/ADR-0003-human-authority-and-shadow-feedback.md)
- [ADR-0004: separate workbench, ledger, and audit boundaries](decisions/ADR-0004-workbench-ledger-and-audit-boundaries.md)

## 9. Verification commands

Run from repository root. These are the checks configured in CI; a green test proves only covered synthetic behavior.

| Area | Command | Purpose |
|---|---|---|
| Typecheck | **npm ci --no-audit --no-fund && npm run lint** | TypeScript (tsc --noEmit). |
| Frontend build | **npm run build** | Production Vite bundle. |
| Frontend utility tests | **node --test src/utils/*.test.ts** | Event replay and SCRN logic. |
| Backend tests | **python -m unittest backend.test_discovery** | CSV parsing, source scope, temporal visibility, scoring, case assembly. |
| Ledger walkthrough | **python backend/check_ledger.py** | Ledger API/database integration. |
| Workbench walkthrough | **python backend/check.py** | Seeded case/disposition/replay flow. |
| Benchmark tests | **python -m unittest experiments.test_reproducibility** | Metric semantics and privacy-safe exports. |
| Browser integration | Install playwright 1.62.0, install Chromium, run preview on port 8821, then **python backend/check_browser.py** | Production browser bundle. |
| Full CI | **.github/workflows/ci.yml** | Frontend, PostgreSQL investigation, browser, and benchmark jobs. |

Checks are defined in [CI](../.github/workflows/ci.yml). They do not satisfy external bank integration, security, performance, practitioner-validation, or regulatory dependencies.
