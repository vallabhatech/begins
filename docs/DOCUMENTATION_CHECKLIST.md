# SCRN project documentation checklist

Complete means the linked material supports the item for this prototype. In progress means partial coverage. Not started identifies a missing deliverable and links to the corresponding plan or workflow.

## 1. Project overview

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Name and description | **Complete** | [README.md](../README.md) |
| Problem and importance | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| Users and needs | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| Goals and measurable criteria | **In progress** | [README.md](../experiments/README.md) |
| Scope and exclusions | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| Virtusa use case alignment | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| User journeys and outcomes | **Complete** | [README.md](../README.md) |
| Glossary | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 2. Research and requirements

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Bank operations | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Dated official sources | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Design implications | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Unverified assumptions | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Interview plan and questions | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Consented anonymous interview notes | **Not started** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Assumption to field finding to change | **In progress** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Functional requirements | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| Nonfunctional requirements | **In progress** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Stories and acceptance criteria | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Research limitations | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |

## 3. Data sources and dictionary

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Publishers, versions, downloads and access dates | **In progress** | [README.md](../experiments/README.md) |
| Licences and permitted uses | **In progress** | [README.md](../experiments/README.md) |
| Size, fields, period and limitations | **Complete** | [README.md](../experiments/README.md) |
| Synthetic, benchmark and institutional data | **Complete** | [README.md](../experiments/README.md) |
| Accepted field dictionary | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Field provenance and meaning | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Timestamp and ordering rules | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Amounts and currencies | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Account and bank identifiers | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Invalid, missing, conflicting and duplicate rows | **Complete** | [ledger.py](../backend/services/ledger.py) |
| Outcome labels excluded | **Complete** | [ledger.py](../backend/services/ledger.py) |
| Retention and deletion | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Privacy plan | **Complete** | [PRIVACY_AND_GOVERNANCE.md](PRIVACY_AND_GOVERNANCE.md) |

## 4. Architecture

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Context and component diagram | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Components | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Import to review flow | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| API contract and examples | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Schema and indexes | **Complete** | [ledger_api.py](../backend/ledger_api.py) |
| Schema versioning and migrations | **In progress** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Local and public architecture | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| External dependencies | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Errors, retries and atomic writes | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Scaling and measured performance | **In progress** | [README.md](../README.md) |
| Decisions and alternatives | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |

## 5. Detection and investigation

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Rules | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Thresholds and rationale | **In progress** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Required history and cold start | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Account and currency scope | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Point-in-time scoring | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Decision evidence IDs | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Case assembly and traversal | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Tie breaking | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Merchant handling | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Mixing bounds and estimates | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Institution visibility | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Partner responses and audit | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Human actions and authority | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |
| False alerts and misses | **Complete** | [README.md](../experiments/README.md) |

## 6. Evaluation

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Objectives and hypotheses | **Complete** | [README.md](../experiments/README.md) |
| Preparation scripts | **Complete** | [README.md](../experiments/README.md) |
| Environment and dependency versions | **Complete** | [README.md](../experiments/README.md) |
| Temporal splits | **Complete** | [README.md](../experiments/README.md) |
| Leakage checks | **Complete** | [README.md](../experiments/README.md) |
| Baselines | **Complete** | [README.md](../experiments/README.md) |
| Fixed capacity metrics | **Complete** | [README.md](../experiments/README.md) |
| Confusion counts and label coverage | **In progress** | [README.md](../experiments/README.md) |
| Results including failures | **Complete** | [README.md](../experiments/README.md) |
| False positives and negatives | **Complete** | [README.md](../experiments/README.md) |
| Reproduction and outputs | **Complete** | [README.md](../experiments/README.md) |
| Interpretation limits | **Complete** | [README.md](../experiments/README.md) |
| Human timing evaluation plan | **Complete** | [README.md](../README.md) |

## 7. API and data operations

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Methods, parameters and responses | **Complete** | [ledger_api.py](../backend/ledger_api.py) |
| Access model | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| CSV limits | **Complete** | [ledger_api.py](../backend/ledger_api.py) |
| Validation and errors | **Complete** | [ledger.py](../backend/services/ledger.py) |
| Idempotency | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Append-only events and audit | **Complete** | [ledger_api.py](../backend/ledger_api.py) |
| Database configuration | **Complete** | [compose.yaml](../compose.yaml) |
| Backup and recovery | **In progress** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Logging and monitoring | **In progress** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Failure runbook | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 8. Frontend guide

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Screens and navigation | **Complete** | [README.md](../README.md) |
| Import steps | **Complete** | [README.md](../README.md) |
| Select source and home | **Complete** | [LedgerDesk.tsx](../src/components/LedgerDesk.tsx) |
| Add partner response | **Complete** | [README.md](../README.md) |
| Inspect discovered case | **Complete** | [README.md](../README.md) |
| Advance and rewind | **Complete** | [README.md](../README.md) |
| Read priority and evidence | **Complete** | [README.md](../README.md) |
| Interpret visibility and uncertainty | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Browser and local behavior | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Accessible controls and status | **In progress** | [LedgerDesk.tsx](../src/components/LedgerDesk.tsx) |
| Screenshots or recording | **Not started** | [check_browser.py](../backend/check_browser.py) |

## 9. Installation and development

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Prerequisites and versions | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Installation | **Complete** | [README.md](../README.md) |
| Environment variables | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Startup | **Complete** | [README.md](../README.md) |
| Database initialization | **Complete** | [compose.yaml](../compose.yaml) |
| Run frontend and API | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Load examples | **Complete** | [README.md](../README.md) |
| Run tests and experiments | **Complete** | [README.md](../experiments/README.md) |
| Troubleshooting | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Shutdown and reset | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 10. Testing and quality

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Parser and validation tests | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Threshold and evidence tests | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Ordering and ties | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Replay backward and forward | **Complete** | [eventReplay.test.ts](../src/utils/eventReplay.test.ts) |
| Hidden later evidence | **Complete** | [eventReplay.test.ts](../src/utils/eventReplay.test.ts) |
| Partner visibility and delays | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Currency and duplicate tests | **Complete** | [test_discovery.py](../backend/test_discovery.py) |
| Database integration | **Complete** | [ci.yml](../.github/workflows/ci.yml) |
| Browser end to end | **Complete** | [check_browser.py](../backend/check_browser.py) |
| Typecheck and build | **Complete** | [47797046499](https://github.com/vallabhatech/begins/actions/runs/47797046499) |
| CI workflow and passing run | **Complete** | [47797046499](https://github.com/vallabhatech/begins/actions/runs/47797046499) |
| Known untested areas | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 11. Security and governance

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Threat model | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Access and roles | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Encryption and secrets | **In progress** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Audit definitions | **Complete** | [ledger_api.py](../backend/ledger_api.py) |
| Minimization and retention | **Complete** | [PRIVACY_AND_GOVERNANCE.md](PRIVACY_AND_GOVERNANCE.md) |
| Consent and accountability | **In progress** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Rule version tracking | **In progress** | [README.md](../README.md) |
| Bias and customer harm | **In progress** | [README.md](../experiments/README.md) |
| Incident response | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Review signal meaning | **Complete** | [PRODUCT_AND_SCOPE.md](PRODUCT_AND_SCOPE.md) |

## 12. Deployment and release

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Target and configuration | **Complete** | [vercel.json](../vercel.json) |
| CI and deployment workflow | **Complete** | [ci.yml](../.github/workflows/ci.yml) |
| Build and deployment verification | **Complete** | [47797046499](https://github.com/vallabhatech/begins/actions/runs/47797046499) |
| Provisioning and migrations | **In progress** | [compose.yaml](../compose.yaml) |
| Rollback | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Release history | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Demo URL and restrictions | **Complete** | [README.md](../README.md) |
| Readiness gaps | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 13. Project management

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Milestones and roadmap | **Complete** | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) |
| Completed and remaining work | **In progress** | [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) |
| Risks and blockers | **Complete** | [FIELD_RESEARCH.md](FIELD_RESEARCH.md) |
| Issue tracking | **Complete** | [issues](https://github.com/vallabhatech/begins/issues) |
| Contribution instructions | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Coding and branching conventions | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Licence and attribution | **In progress** | [README.md](../experiments/README.md) |
| Acknowledgments | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |

## 14. Demo and presentation

| Documentation item | Status | Evidence or next work |
|---|---|---|
| Three minute guide | **Complete** | [README.md](../README.md) |
| One minute summary | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Case with evidence | **Complete** | [README.md](../README.md) |
| Explain bank visibility | **Complete** | [README.md](../README.md) |
| Benchmark failures | **Complete** | [README.md](../experiments/README.md) |
| Architecture diagram | **Complete** | [LEDGER_ARCHITECTURE.md](LEDGER_ARCHITECTURE.md) |
| Backup screenshots or recording | **Not started** | [check_browser.py](../backend/check_browser.py) |
| Judge questions and answers | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
| Claims checklist | **Complete** | [OPERATIONS_GUIDE.md](OPERATIONS_GUIDE.md) |
