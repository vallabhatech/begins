# ADR-0004: Separate workbench, ledger, and audit boundaries

- **Status:** Accepted as an incremental prototype boundary; integration remains open
- **Date:** 2026-12-08

## Context
Two workflows exist:
1. The five-scenario workbench uses typed React cases, seeded mock scenarios, disposition/candidate/replay actions, and a workbench state store.
2. The ledger discovery desk imports CSV into ledger_events, derives discovered_cases, and exposes separate ingestion/queue/detail routes.

They do not share one case schema or the same decision lifecycle. Persistence/audit differ too: ledger event rows have database triggers rejecting UPDATE/DELETE; workbench audit events are stored in replaceable records state without an immutable audit-table trigger or hash chain. Ledger audit rows are import receipts, not human dispositions.

## Decision
Keep the paths explicitly separate instead of implying that CSV-discovered cases automatically support the seeded workbench's decision and feedback lifecycle. Do not claim a unified case store or tamper-evident investigator audit.

Before joining them, define a common case/evidence/disposition contract, stable identifiers, transaction semantics, migration plan, and tests spanning import → case → human decision → audit.

## Alternatives considered
1. **Describe both as one complete flow:** rejected because this overstates current connectivity.
2. **Refactor persistence as part of documentation issue #3:** rejected; high-risk and outside verified scope.
3. **Document bounded paths and make convergence a follow-up:** accepted.

## Consequences
- Docs/demos must name the path being shown.
- Workbench audit is structured but not immutable/tamper-evident.
- Ledger-event immutability must not be generalized to audit records.
- Future integration requires schema, migration, API, security, and regression review.

## Evidence
- [Workbench API adapter](../../src/services/scrnApi.ts)
- [Workbench state/audit](../../src/services/workbench.ts)
- [FastAPI persistence](../../backend/app.py)
- [CSV ledger routes/audit](../../backend/ledger_api.py)
- [Requirements and contradictions](../REQUIREMENTS.md)
