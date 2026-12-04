# System Architecture

## Status

This is a proposed architecture for a local hackathon prototype, not a deployed banking architecture. Begin as a modular monolith so the team can build and run the full workflow locally. Split services only if measured needs justify it.

## Logical components

1. Demo simulator and replay runner: emits deterministic synthetic transactions, reports, device/IP changes, and cash-out events.
2. Ingestion/API: validates event schemas, timestamps, source labels, idempotency keys, and simulated institution boundaries.
3. Feature and relationship layer: computes point-in-time behavioral features and builds a temporal entity graph.
4. Detection layer: combines transparent rules and anomaly indicators into signals with provenance.
5. Case orchestration: deduplicates and groups related alerts, ranks cases, and maintains case state.
6. Investigator console: presents queues, timelines, entity links, evidence, and human dispositions.
7. Typology lab: stores versioned candidate detections, replays them in shadow mode, and reports comparisons.
8. Audit and evaluation: records actor actions and detector versions; calculates reproducible results.
9. Optional narrative helper: summarizes retrieved case evidence only. It is not on the urgent scoring path and has a deterministic fallback.

## Proposed stack

- Python 3.11+ and FastAPI for API and domain services.
- PostgreSQL for events, cases, detector versions, and audit data. SQLite may be used only if it materially reduces initial setup complexity.
- NetworkX for a small prototype temporal graph, behind a repository interface.
- Pandas/NumPy and scikit-learn for offline preparation and baseline anomaly experiments.
- React, TypeScript, and Vite for the investigator interface.
- Docker Compose for reproducible local startup.
- Server-Sent Events or polling for updates; choose the simplest reliable method.

These are proposals, not dependencies already present.

## Context and component flow

Synthetic simulator → validated ingestion → feature and graph layer → detection signals → case orchestration → investigator console.

The console records dispositions and candidate typologies. The typology lab replays candidates on held-out windows and writes evaluation results to the store. A future bank adapter is an optional boundary only; the prototype runs without it.

## Event-to-case sequence

1. Simulator or future approved source emits a timestamped event/report.
2. Ingestion validates, labels source, and deduplicates.
3. Detection computes point-in-time features and evidence signals.
4. Case service links relevant activity and updates priority.
5. Analyst reviews, dispositions, and provides rationale.
6. Audit service appends the action without rewriting history.

## Data flow and boundaries

- Source events are immutable inputs.
- Normalized events carry source, event time, observed time, and schema version.
- Derived features carry calculation window and availability time.
- Detection outputs reference evidence IDs and detector version.
- Cases reference alerts and evidence; audit entries are append-only.
- Candidate typologies are evaluated in shadow mode before human-authorized promotion.

## Reliability and latency

- Keep urgent scoring deterministic and local; do not wait for an LLM.
- Make ingestion idempotent so replay does not duplicate cases.
- Track event time separately from observation/ingestion time.
- Show stale or missing feeds visibly; never treat missing data as a clean signal.
- Measure event-to-signal and event-to-case latency under stated local load. Do not promise a production SLA from a laptop demo.
