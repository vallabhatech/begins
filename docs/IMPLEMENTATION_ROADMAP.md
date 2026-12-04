# Implementation Roadmap

## Current status

The repository began empty. This commit establishes planning documents only. No backend, frontend, synthetic dataset, detector, or test suite is implemented.

## Delivery principle

Build one complete vertical slice first, then broaden signal coverage. Each phase should leave the system runnable and demonstrable. Keep scoring deterministic and integrations optional.

## Phase 0 — Alignment and contracts

- Confirm team roster, available time, judging checkpoint, and ownership.
- Confirm sponsor requirements, demo resources, and expected data interface.
- Agree on the first demo scenario.
- Freeze event, signal, case, disposition, and candidate contracts.
- Separate demo features from future integration features.

**Exit:** agreed scope, owners, event schema, and acceptance criteria.

## Phase 1 — Local skeleton and simulator

- Create backend/frontend skeleton and Docker Compose.
- Add health endpoint and configuration validation.
- Build deterministic synthetic event generator with evaluation-only truth isolation.
- Add reset/seed flow and normal plus scam-to-cash-out scenarios.

**Exit:** one command starts the app; seed and reset are reproducible.

## Phase 2 — Detection vertical slice

- Validate/store events with idempotency.
- Implement initial point-in-time behavioral and velocity features.
- Implement recipient fan-in, rapid onward movement, and cash-out signals.
- Emit explainable signals with evidence references.
- Add temporal entity links and case grouping.

**Exit:** replay creates a case whose reasons trace to event evidence.

## Phase 3 — Investigator case room

- Build prioritized queue, case detail, timeline, graph, and evidence panel.
- Add analyst dispositions and rationale.
- Add append-only audit events.
- Distinguish observed facts, derived signals, hypotheses, and unavailable information.

**Exit:** investigator can review and disposition a complete simulated case.

## Phase 4 — Typology lab and evaluation

- Define a safe declarative candidate detector format.
- Add versioning, review status, chronological replay, and rollback metadata.
- Compare baseline and candidate on held-out simulated time windows.
- Report precision/recall, false alerts, queue size, and latency with caveats.

**Exit:** candidate evaluates in shadow mode without changing active behavior.

## Phase 5 — Demo hardening

- Add validation, error states, stale-data indicators, and accessibility basics.
- Make replay/reset reliable.
- Rehearse on a clean machine.
- Update README with actual setup, commands, screenshots, and measured results only after implementation.
- Record open gaps and decisions.

**Exit:** two consecutive clean demo runs and no unsupported claims.

## Optional later work

Only after the vertical slice is reliable: more typologies, better anomaly methods, institution-approved adapters, stronger deployment security, and privacy-preserving cross-institution signals with sponsor/legal approval.

## Scope guard

Do not add Kafka, multi-agent orchestration, graph database, LLM dependency, or production integrations merely because they sound enterprise-grade. Add them only when the working workflow needs them and the team can explain their value.
