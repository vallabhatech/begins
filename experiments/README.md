# Reproducing the benchmarks

The benchmark runner uses Python 3.12 and the exact package versions in requirements.txt. Original datasets stay outside the checkout; no customer accounts or downloaded source data belong in Git.

## One-command reproduction

Download the original releases and place the files in one local data directory. IBM files may be in that directory or in a subdirectory. Put the three Elliptic CSV files together in a single subdirectory.

Expected files:

- HI-Small_Trans.csv
- HI-Small_Patterns.txt
- elliptic_txs_features.csv
- elliptic_txs_classes.csv
- elliptic_txs_edgelist.csv

Install the pinned environment and run the complete suite:

~~~sh
python -m pip install -r experiments/requirements.txt
python -m experiments.reproduce --data-dir /data/scrn
~~~

The runner verifies every SHA-256 fingerprint before starting. It then runs the IBM 10,000-row evaluation, the bank-070 and bank-001 longitudinal checks, and the Elliptic evaluation. Generated JSON is written to experiments/.reproduction-output and compared with the four committed files in experiments/results. A mismatch exits non-zero while retaining the generated output for inspection.

The run_metadata.json file records the input hashes, Python and dependency versions, platform, code revision, thread limits, wall-clock and CPU time, and process peak resident memory after each experiment. Resource figures describe the runner process; they are not model-only timings.

The runner also writes benchmark_cases.csv. The IBM short-window section contains its missed labeled test debit and the two high-ranked V1 false-alert examples. The separate bank-070 section contains every labeled test debit. For each case it records the hash-derived transaction ID, ground-truth class, V1/V2 scores and ranks, threshold decisions, and a concise explanation. In particular, the bank-070 rows show the three labeled debits V1 caught but V2 lost, with the fixed funding ratio and V2 historical fan-in signals that explain the different outcomes. The export intentionally omits raw accounts, counterparty names, timestamps, and amounts. Transaction IDs are deterministic hashes derived by the existing ledger normalizer.

## Pinned input fingerprints

| Original input | Expected SHA-256 |
| --- | --- |
| HI-Small_Trans.csv | b19d39f515523373f991b689c07e11e7b0b95c17a2c27a87d91584ae16c5b040 |
| HI-Small_Patterns.txt | 2c546b5ce6009e73851f0139af053cf845f08bf92f3bc82fe1eb937dec2ef39b |
| elliptic_txs_features.csv | fd7f83573443c9e302e371d3f110e3b6224160f5d1ed8a287757936127800ff0 |
| elliptic_txs_classes.csv | 93e2e7b2405c735ba752bf6ba06b947561deddd1f5a8fc91e46f6a4c0e439493 |
| elliptic_txs_edgelist.csv | a35053ba68a98e4382cae2ba65b9d9e36b23b6439e02dff084971b1b72a5156e |

## Source releases

The IBM inputs are HI-Small_Trans.csv and HI-Small_Patterns.txt from the [IBM AML-Data release](https://github.com/IBM/AML-Data) and its [Kaggle mirror](https://www.kaggle.com/datasets/ealtman2019/ibm-transactions-for-anti-money-laundering-aml). Elliptic inputs are the features, classes and directed edge list from the [Elliptic dataset](https://www.kaggle.com/datasets/ellipticco/elliptic-data-set); see the [Elliptic paper](https://arxiv.org/abs/1908.02591).

## Results from the releases

| Held-out population and model | Confirmed illicit / 20 reviews | Confirmed illicit / 50 reviews | Recall at 5% of population |
| --- | ---: | ---: | ---: |
| IBM 10,000-row slice, fixed rule | 0/20 | 0/50 | 0/1 |
| IBM 10,000-row slice, behavioral rule | 0/20 | 0/50 | 0/1 |
| Elliptic, local transaction features | 18/20 | 47/50 | 62.14% |
| Elliptic, local plus incoming one-hop features | 12/20 | 30/50 | 62.42% |

**IBM short window.** We searched all 5,078,345 input rows for the first 10,000 chronologically on or after noon September 2. Sorting uses timestamp, then original source position. The selected slice contains nine labeled rows and spans 20 minutes. Warmup covers 12 minutes, validation covers four, and the last four contain 1,776 transactions with one positive. Both ranking policies missed it. V1 crossed its threshold 181 times on test (zero labeled). V2 abstained throughout because no customer had three prior days. Ranking the top K always consumes the review budget even when the rule abstains. Hash IDs are deterministic tie breakers. A funding trace may still be relevant when the debit itself has a negative label. IBM's independent pattern file links the slice to five patterns, each represented by just one edge. The slice cannot establish a chain-recovery rate.

**Bank 070 multi-day check.** September 1–5 supplies warmup, September 6–7 is validation, and September 8 onward is held out. The deterministic sample contains 16,540 rows but only one sampled account with debits, so this is a concentrated stress test, not a bank-wide estimate. The test cohort has 4,719 debits and nine labeled positives. V1 (fixed threshold) raised 1,536 alerts and caught three labeled debits; V2 (behavioral threshold) raised 41 alerts and caught none. Both policies had zero confirmed positives in the first 50 ranked reviews. The generated case-level CSV shows all nine labeled debits and the two separate IBM short-window false-alert examples. For each of the three V1-positive/V2-negative bank-070 cases, the report includes the fixed funding ratio, V2 history days, burst sender count, fan-in z-score when available, and an outcome explanation. Do not interpret V2's smaller alert count as an improvement: it lost all three labeled alerts V1 found.

**Bank 001 coverage check.** The deterministic sample supplied 3,440 records across 62 sampled accounts with debits. The 678 test debits had no labeled positives. Recall is therefore undefined and serialized as null, not zero. V1 raised 25 threshold alerts and V2 raised none. This second bank is exploratory and cannot establish performance where the test cohort has no positive labels.

**Elliptic.** Time steps 1–29 train the classifier, 30–34 select a tree size by average precision, and 35–49 provide a single held-out ranking. No test labels enter feature construction or fitting. We discard the supplied 72 aggregate features. The graph model adds means of 93 parent-local features and log in-degree. A directed spent input establishes precedence within a coarse time bin. The original feature anonymization limits what can be independently verified about their production. Labels do not carry an availability timestamp. These are pooled review budgets across the test horizon, not per-shift performance. Of 67,504 held-out nodes, 50,834 have unknown labels. Unknowns remain in the review-population denominator, are excluded from fitting and known-label precision, and are reported separately. Precision among known labels and confirmed yield among all reviewed rows are intentionally different measures.

**Failure audit.** At the 3,376-review cutoff, graph-ranked transactions 196269119 (rank 1,341) and 106364923 (rank 1,680) were labeled licit. Transaction 73042467, labeled illicit, moved from rank 22,187 to 51,645. Both models missed it, and graph context pushed it farther down. The release provides no reliable merchant or payroll identities for explaining these cases. The IBM 10k result includes two specific negatively labeled debits with maximum fixed score. Use the published hash-derived IDs to reproduce individual decisions. These benchmarks measure labeled laundering or illicit Bitcoin activity. Indian scam detection, intervention latency and recovered rupees require different evidence.

## Original component commands

For focused debugging, the component commands remain available:

~~~sh
python -m experiments.evaluate_scn --ibm /data/HI-Small_Trans.csv --patterns /data/HI-Small_Patterns.txt --out ibm.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python -m experiments.evaluate_scn --elliptic /data/elliptic --out elliptic.json
python -m experiments.bank_history /data/HI-Small_Trans.csv bank-history.json --bank 070
~~~

The short-window command can also create an untouched 5,000-row demo file with --demo-out and a fictional mixed file with --mixed-demo-out. Those outputs are demonstrations only and are never inputs to benchmark metrics.

[Bank 070 results](results/bank_070.json) · [Bank 001 results](results/bank_001.json) · [IBM metrics and pattern coverage](results/ibm.json) · [Elliptic metrics, hashes and failure records](results/elliptic.json)
