# Ledger discovery

The original five training scenarios continue to use the shared TypeScript workbench. The ledger desk accepts previously unseen records. Its Python ingestion, profile, discovery and attribution modules run in both FastAPI and a pinned Pyodide browser worker. The public demo fetches the Python runtime from the same origin, runs the CSV locally and loses imported state on refresh. Docker serves its own assets with FastAPI and persists records across sessions.

```mermaid
flowchart TD
  A[Home ledger] --> C[Validate source and normalize]
  B[Partner disclosure] --> C
  C --> D[Append-only ledger events]
  D --> E[Prior account history]
  E --> F[Score outgoing payment]
  D --> G[Trace time-respecting transfers]
  F --> G
  G --> H[Case evidence and visibility]
  H --> I[Investigator replay]
```

## Storage and ingestion

POST a UTF-8 text/csv body to `/api/ingest/csv?home=A&source=A`. Partner imports also require an offset-aware `received_at`. GET `/api/discovery?home=A` and `/api/discovery/{id}?home=A&hours=24`. Each workspace is scoped to one home bank. Shared database transactions serialize writes, append events and refresh both projections and the import audit atomically. Accepted imports append audit entries. Identical retries return duplicate counts. Append-only guards reject UPDATE/DELETE on ledger rows. Separate indexes support occurrence and receipt times. The local prototype rebuilds projections from all accumulated rows; sustained bank-scale throughput and multi-user access control remain unevaluated.

Use `tx_id,event_time,observed_at,from_bank,from_account,to_bank,to_account,amount,currency,payment_rail,channel`. Canonical rows require stable transaction IDs and may not contain outcomes or case IDs. Original IBM headers are recognized separately. The adapter discards outcome labels and retains both payment and receiving amounts and currencies. Since IBM omits IDs and arrival times, identical file imports use a hash of the observable fields plus a per-file occurrence number, and receipt defaults to event time in UTC. Repartitioning indistinguishable duplicates across overlapping IBM files cannot establish stable transaction identity. Use canonical IDs for incremental imports.

## What an alert means

An account is scoped by institution, ID and currency. For each debit, both rules examine previously received credits during the preceding 30 event-time minutes. V1 requires at least 65% cumulative onward value since the earliest eligible credit. V2 also requires fan-in more than three standard deviations above the customer's same UTC window on prior days. The standard deviation has a floor of one sender. Three complete days are required. The profile reports the trailing inflow count, paid/received ratio, 7-day counterparty count and typical UTC settlement hour. Account observation age is a proxy for history coverage. A missing feed day looks like zero activity. Debit-time decisions are immutable as of receipt. An equal-receipt batch is scored against strictly earlier batches. A late credit can inform subsequent debits. Separate reversals and an arrival-triggered re-review of old debits are future extensions.

The case ID follows the triggering debit, so repeated alerts on one account can create multiple review items. This first implementation assembles a time-respecting subgraph per alert. It does not equate a connected component with collusion. By default the trace covers 24 hours on either side of the seed. The replay tracks occurrence time, receipt time and earliest link availability; a later bridge may reveal an older event. Equal link times reveal shallower paths first, then order by receipt time and transaction ID. Accounts at a second bank remain external until disclosed edges arrive. The lead-time comparison measures from the triggering debit's receipt to the actual observed cash-out event time. It describes an opportunity for human review. The service has no payment authority.

## Funds mixing

A single nominated incoming payment is the first eligible source credit by receipt time and transaction ID. Without a known opening balance, its share of an outgoing debit ranges from zero to the smaller of the incoming credit and debit, divided by the debit. FIFO and pro-rata are conditional estimates under the minimum opening balance consistent with visible movements. Amounts are calculated as decimals and accounts are separated by currency. Estimates cover the nominated debit. They are not a proof of ownership or a downstream recovery amount.

## Provenance and attribution limits

Every linked event retains its source institution, the source's observation time, the effective receipt time in the home workspace, and the earliest time its complete path became knowable. The response also includes the deterministic transaction-ID path and hop depth used for that first availability. Path availability is the latest effective receipt time along the path; ties prefer fewer hops and then the lexicographically stable transaction-ID path. Edges with equal event times are not chained because their intra-timestamp order is unknown. A replay therefore reveals a late-disclosed historical event only after the connecting bridge is received.

The forward trail reports its terminal account(s). An external endpoint without partner-sourced onward records is marked **EXTERNAL_UNOBSERVED**; an endpoint reached by disclosed partner records is marked **DISCLOSED_TRAIL_END**. Neither status means that no further activity occurred. It marks only the end of this workspace's currently disclosed evidence.

Attribution is scoped to the exact institution, account, and currency on the debit side. The payment amount is the sender-side amount; an incoming movement uses its receiving-side amount and receiving currency. A cross-currency transfer therefore affects only the currency pool actually credited, not the sender's pool. Known prior debits and credits in the nominated account currency are reported separately. FIFO and pro-rata values are conditional estimates under the minimum opening balance needed to support the visible movement sequence and target debit. Unknown opening funds or omitted history can change both estimates. With no authoritative opening balance, the conservative source-share lower bound remains zero and the upper bound cannot exceed the lesser of the nominated credit and target debit.

Point estimates are withheld when same-currency movements share an event timestamp, since sorting those records by ID would invent a FIFO order. Bounds/estimates are uncomputable when the source credit is missing or unavailable at the decision time, the source is not strictly earlier than the target debit, the source and debit do not identify the same currency-scoped account, or either amount is non-positive. These values are explanatory estimates, not proof of ownership, legal attribution, or recoverable funds.
