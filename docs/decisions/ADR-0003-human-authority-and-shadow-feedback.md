# ADR-0003: Human authority and shadow-only detector feedback

- **Status:** Accepted for prototype
- **Date:** 2026-12-08

## Context
Behavioral indicators and connected-account graphs can be incomplete or misleading. A high amount, shared device/IP, merchant relationship, or pass-through ratio is not proof of fraud. Detector changes can increase false alerts or review burden. The prototype has no payment-system authority or validated institution-specific policy.

## Decision
- Treat detector output and priority as review leads, not fraud probabilities or verdicts.
- Require a human-selected disposition and rationale in the seeded workbench.
- Keep candidates in Draft, In Review, Shadow Mode, or explicitly demo-only states.
- Use fixed synthetic fixtures for replay; a successful replay never activates a detector.
- Do not implement holds, freezes, rejections, recalls, liens, customer accusations, or automatic law-enforcement escalation.

## Alternatives considered
1. **Automatically act on a rule/graph threshold:** rejected; no authority, calibration, safeguards, or full cross-bank view exists.
2. **Promote after a fixture replay:** rejected; fixture results cannot establish production performance.
3. **Human review plus shadow evaluation:** accepted for the proof of concept.

## Consequences
- Demo analyst can record Confirm, Escalate, Dismiss, or Need more information with rationale.
- Approved (Demo Only) must not be described as a live detector deployment.
- UI actor is not authenticated identity; production RBAC/four-eyes controls remain gaps.
- Practitioner feedback is outstanding; PCE-01/PCE-02 tests are not practitioner sign-off.

## Evidence
- [Product scope](../PRODUCT_AND_SCOPE.md)
- [Privacy/governance](../PRIVACY_AND_GOVERNANCE.md)
- [Disposition validation](../../src/utils/scrnLogic.ts)
- [Replay implementation](../../src/services/workbench.ts)
- [Practitioner status](../FIELD_RESEARCH.md)
- [Requirements INV-002 / FBK-001 / FBK-002](../REQUIREMENTS.md)
