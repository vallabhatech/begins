# ADR-0001: Synthetic data and no live-bank connectivity

- **Status:** Accepted for prototype; not a production approval
- **Date:** 2026-12-08

## Context
SCRN demonstrates an investigation workflow for suspected scam-to-cash-out activity. The repository contains synthetic ledgers, seeded case scenarios, and a manually supplied partner CSV. No bank credentials, partner API, payment switch, or approved customer-data environment is provided. Product scope excludes live banking, real customer data, holds, freezes, recalls, and law-enforcement notifications.

A source-bank label in an uploaded CSV is not proof that the file came from that institution or that its disclosure is lawful.

## Decision
Use synthetic and public research data only in the repository/demo. Keep partner visibility as an explicit manual fixture/import. Do not connect to a live bank, infer unseen partner records, send customer data to an external model, or execute payment/enforcement actions.

Any institutional pilot is a separate governance gate. Before using non-synthetic data, the institution must approve purpose, lawful basis, field mapping, source authentication, access controls, retention, deletion, deployment, and incident handling.

## Alternatives considered
1. **Connect a live bank feed now:** rejected; no source contract, credentials, authorization, or security boundary exists.
2. **Infer second-bank activity from a transfer destination:** rejected; destination code does not expose the receiving institution's ledger.
3. **Use a synthetic partner response:** accepted to demonstrate delayed evidence without claiming actual access.

## Consequences
- Demos are reproducible and avoid customer data.
- The demo cannot establish live-bank accuracy, disclosure rights, response times, or recoverability.
- Partner files must be labelled synthetic or institution-approved; the two cannot be conflated.
- A pilot needs authenticated source provenance and institutional authorization, not a trusted source string.

## Evidence
- [Product scope](../PRODUCT_AND_SCOPE.md)
- [Privacy and governance](../PRIVACY_AND_GOVERNANCE.md)
- [Source handling](../../backend/services/discovery.py)
- [Field-research limitations](../FIELD_RESEARCH.md)
- [Requirements VIS-001 / NFR-001](../REQUIREMENTS.md)
