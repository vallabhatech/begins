# ADR-0002: Temporal provenance and explicit partner visibility

- **Status:** Accepted for prototype
- **Date:** 2026-12-08

## Context
A bank's own transaction record and a later response from another institution are different observations. Sorting only by transaction event time would make partner evidence appear before the home institution received it. The synthetic partner ATM record occurred/was source-observed at 17:19 UTC and the partner response was received at 17:44 UTC.

## Decision
Keep distinct time fields:
- event_time: when the transaction/cash-out occurred.
- source_observed_at: observation time supplied by the source record.
- observed_at: effective time the home workspace could use the record; for partner imports this is no earlier than receipt.
- linked_at: earliest time the complete evidence path makes the record visible in a case.

Require explicit partner-source import. A destination-bank code alone does not disclose the recipient's data. On replay, a row/path is unavailable until its evidence path is available.

## Alternatives considered
1. **Sort only by event time:** rejected; late reports would appear known too early.
2. **Use only import time:** rejected; loses original event/observation provenance.
3. **Keep source and effective receipt times:** accepted for an honest point-in-time view and delayed-bridge replay.

## Consequences
- Timelines distinguish what happened from what was knowable.
- A later response may reveal a historical event; linked_at may be later than event/source-observation time.
- A missing partner feed means unknown/unavailable, not proof that no downstream activity exists.
- Synthetic fields are not a universal bank disclosure schema; each real source needs validation.
- Each linked edge carries its deterministic transaction-ID path, hop depth, and path-availability time. Equal event-time edges are not chained because their intra-timestamp order is unknown.
- Funds estimates are scoped to the exact account currency and disclose source/debit amounts, prior same-currency movements, minimum-opening assumptions, and reasons that point estimates or bounds cannot be computed.

## Evidence
- [Ledger import](../../backend/services/discovery.py)
- [Availability propagation](../../backend/services/discovery.py)
- [PCE-01 and late-bridge tests](../../backend/test_discovery.py)
- [Ledger architecture](../LEDGER_ARCHITECTURE.md)
- [Requirements VIS-001 / VIS-002](../REQUIREMENTS.md)
