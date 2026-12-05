# Scam-to-Cashout Response Network

**Challenge:** Virtusa Jatayu Season 6 — Use Case 2: Forward Deployed Engineering, Behavioral Fraud Intelligence  
## Run the investigation desk locally

Install Docker with Compose, clone this repository, and run:

```sh
docker compose up --build
```

Open http://localhost:8000. FastAPI serves the built React app and runs the same TypeScript investigation rules used by the public Vercel demo. PostgreSQL stores the shared local workspace in a named volume. The public demo stores each visitor's work in their browser. The local stack is intended for a single trusted analyst on a laptop.

## Demonstrate one investigation

1. Open Operations desk and run the main scenario. Open case SCRN-CASE-1042. Compare the initial transfer with the two onward transfers, then inspect the withdrawal attempt on account ending 4118.
2. Compare event and observation times. Inspect the evidence for an earlier intake involving the receiving account. Review hypotheses and unavailable records before choosing a disposition. Geographic inconsistency requires reliable location history, which these fixtures lack.
3. Escalate the case with a rationale. Open Activity record and find the decision. Reload to confirm persistence.
4. In Typology lab create a draft with one condition, onward fan-out recipient count at least 2. Run it against the full five-fixture window. Change the threshold to 3, save, and repeat. Use Saved comparison to inspect earlier runs and detector versions.
5. Use Reset data to restore the synthetic workspace. Each reset clears reviewer changes and replay history.

## Evaluate

Run `python backend/check.py` against a **disposable running local workspace**. It resets the demo, checks the transfer chain and disposition, compares replay results, and prints elapsed assembly time. CI runs the same check with PostgreSQL. Fixture reference labels cover three simulated scam chains and two controls. Rule evaluation uses numerical evidence before reading evaluation labels. The typical ticket is a seeded proxy for the customer median. Cash-out timing comes from fixture timestamps. Text exclusions and evidence requirements are reviewer annotations.

To measure human review time, give a reviewer the same raw events and ask them to identify the onward accounts, withdrawal status and evidence IDs. Record elapsed time and correctness, then repeat with the desk on a comparable unseen case. No timed human comparison has been collected.

## Architecture

The API contract is visible at http://localhost:8000/docs. The frontend calls named workbench operations under `/api/workbench/`. FastAPI serializes each read or mutation inside a database transaction. A short-lived Node worker executes the shared rules. The database keeps ordered case, candidate, replay and audit records, plus the synthetic entity and transaction catalog. Evidence and account links are embedded in each case. This layout favors reproducibility on five small scenarios. Performance at bank volumes has not been evaluated.

## Documentation

- [Product brief and scope](docs/PRODUCT_AND_SCOPE.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Data and detection design](docs/DATA_AND_DETECTION.md)
- [Privacy and governance](docs/PRIVACY_AND_GOVERNANCE.md)
- [Evaluation and demo plan](docs/EVALUATION_AND_DEMO.md)
- [Implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md)

