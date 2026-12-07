# Reproducing the benchmarks

Use Python 3.12 and run from the repository root. Download the original releases into a directory outside the checkout. The IBM inputs are `HI-Small_Trans.csv` and `HI-Small_Patterns.txt`. For Elliptic, extract the features, classes and directed edge list. No customer accounts or downloaded datasets are bundled. [IBM release and generator](https://github.com/IBM/AML-Data) · [IBM files](https://www.kaggle.com/datasets/ealtman2019/ibm-transactions-for-anti-money-laundering-aml) · [Elliptic dataset](https://www.kaggle.com/datasets/ellipticco/elliptic-data-set) · [Elliptic paper](https://arxiv.org/abs/1908.02591)

```sh
python -m pip install -r experiments/requirements.txt
python -m experiments.evaluate_scn --ibm /data/HI-Small_Trans.csv --patterns /data/HI-Small_Patterns.txt --out ibm.json --demo-out /tmp/ibm-original.csv --mixed-demo-out /tmp/ibm-mixed.csv
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python -m experiments.evaluate_scn --elliptic /data/elliptic --out elliptic.json
OPENBLAS_NUM_THREADS=1 python -m experiments.bank_history /data/HI-Small_Trans.csv bank-history.json
```

## Results from the releases

| Held-out population and model | Confirmed illicit / 20 reviews | Confirmed illicit / 50 reviews | Recall at 5% of population |
| --- | ---: | ---: | ---: |
| IBM 10,000-row slice, fixed rule | 0/20 | 0/50 | 0/1 |
| IBM 10,000-row slice, behavioral rule | 0/20 | 0/50 | 0/1 |
| Elliptic, local transaction features | 18/20 | 47/50 | 62.14% |
| Elliptic, local plus incoming one-hop features | 12/20 | 30/50 | 62.42% |

**IBM.** We searched all 5,078,345 input rows for the first 10,000 chronologically on or after noon September 2. Sorting uses timestamp, then original source position. The opening 10,000 rows of the file by time had too few distinct timestamps for three windows. The selected slice contains nine labeled rows and spans 20 minutes. Warmup covers 12 minutes, validation covers four, and the last four contain 1,776 transactions with one positive. Both ranking policies missed it. V1 crossed its threshold 181 times on test (zero labeled). V2 abstained throughout because no customer had three prior days. Ranking the top K always consumes the review budget even when the rule abstains. Hash IDs are deterministic tie breakers. A funding trace may still be relevant when the debit itself has a negative label. IBM's independent pattern file links the slice to five patterns, each represented by just one edge. The slice cannot establish a chain-recovery rate. The separate longitudinal command retains full histories for a deterministic account sample at bank 070.

**Elliptic.** Time steps 1–29 train the classifier, 30–34 select a tree size by average precision, and 35–49 provide a single held-out ranking. No test labels enter feature construction or fitting. We discard the supplied 72 aggregate features. The graph model adds means of 93 parent-local features and log in-degree. A directed spent input establishes precedence within a coarse time bin. The original feature anonymization limits what can be independently verified about their production. Labels do not carry an availability timestamp. These are pooled review budgets across the test horizon, not per-shift performance. Of 67,504 held-out nodes, 50,834 have unknown labels. Among labeled top-20 and top-50 selections, observed precision was 100% for both models. The table reports confirmed yield among *all* reviews. Unknowns remain unknown.

**Failure audit.** At the 3,376-review cutoff, graph-ranked transactions 196269119 (rank 1,341) and 106364923 (rank 1,680) were labeled licit. Transaction 73042467, labeled illicit, moved from rank 22,187 to 51,645. Both models missed it, and graph context pushed it farther down. The release provides no reliable merchant or payroll identities for explaining these cases. The IBM 10k result includes two specific negatively labeled debits with maximum fixed score. Use the published IDs to reproduce individual decisions. These benchmarks measure labeled laundering or illicit Bitcoin activity. Indian scam detection, intervention latency and recovered rupees require different evidence.

## Multi-day check

The 10,000-row slice is too short to evaluate historical profiles. We therefore retained all transactions touching a deterministic sample of home accounts, including their low-value history. September 1–5 supplies warmup, September 6–7 is validation, and September 8 onward is held out. The sample from bank 070 comprised 16,540 rows but only one sampled account with debits. It is a concentrated stress test. Of nine labeled test debits, V1 caught three in 1,536 threshold alerts and V2 caught zero in 41 alerts. Both had zero confirmed hits in the first 50 reviews. Fewer alerts alone would have obscured the three losses. We subsequently ran the same selection and thresholds with `--bank 001` to check coverage at another institution. This second bank is exploratory. It supplied 3,440 records across 62 sampled accounts with debits. The 678 test debits had no labeled positives, so recall is undefined. V1 raised 25 threshold alerts and V2 raised none.

[Bank 070 results](results/bank_070.json) · [Bank 001 results](results/bank_001.json)

## Demonstration files

`--demo-out` writes the first 5,000 unaltered source rows. `--mixed-demo-out` writes 4,972 original rows and 28 declared fictional control rows, including two rapid-pass-through chains and a regularly settling merchant. Use bank 070 for both source and home. The two injected chains serve as integration checks only. Benchmark metrics are computed on unmodified inputs. The home and partner examples available directly in the UI are entirely fictional.

[IBM metrics and pattern coverage](results/ibm.json) · [Elliptic metrics, hashes and failure records](results/elliptic.json)
