import { useEffect, useState } from "react";
import { ledgerRequest, persistent } from "../services/ledgerClient";

interface Profile {
  history_days: number;
  fan_in_z: number | null;
  burst_senders: number;
  rolling_30d_inflow_count: number;
  unique_counterparties_7d: number;
  typical_settlement_cadence: number | null;
}
export interface Candidate {
  id: string;
  seed: string;
  account: string[];
  fixed: boolean;
  behavioral: boolean;
  ratio: number;
  observed_at: string;
  profile: Profile;
  evidence: string[];
}
interface LedgerRow {
  tx_id: string;
  event_time: string;
  observed_at: string;
  linked_at: string;
  from_bank: string;
  from_account: string;
  to_bank: string;
  to_account: string;
  amount: string;
  currency: string;
  source_bank: string;
  source_observed_at: string;
  link_depth: number;
  link_path: string[];
  link_direction: string;
}
interface Detail extends Candidate {
  events: LedgerRow[];
  attribution_source: string;
  attribution: {
    min_tainted_share: number | null;
    max_tainted_share: number | null;
    fifo_share: number | null;
    pro_rata_share: number | null;
    assumed_opening: string | null;
    status: string;
    estimate_status: string;
    reason?: string;
    currency: string;
    source_amount: string | null;
    debit_amount: string;
    known_prior_debit_amount: string;
    known_prior_debit_count: number;
    known_prior_credit_amount: string;
    known_prior_credit_count: number;
    opening_balance_assumption?: string;
    estimate_assumption?: string;
    bounds_basis?: string;
    limitations?: string[];
  };
  trail_boundaries: {
    bank: string;
    account: string;
    currency: string;
    status: string;
    last_transaction_ids: string[];
  }[];
  cashouts: {
    id: string;
    event_time: string;
    observed_at: string;
    lead_seconds: number;
  }[];
}
interface Receipt {
  accepted: number;
  duplicates: number;
  out_of_scope: number;
  source_bank: string;
  partner_received_at: string | null;
}
interface Queue {
  cases: Candidate[];
  audit: Receipt[];
}
const btn =
  "border border-slate-300 bg-white rounded px-3 py-2 hover:border-slate-600 disabled:opacity-50";
const pct = (n: number | null) => n == null ? "Not available" : (n * 100).toFixed(1) + "%";
const clock = (s: string) => s.replace("T", " ").replace(".000000+00:00", "Z");
const pctSpan = (lo: number | null, hi: number | null) => pct(lo) + " to " + pct(hi);
function DeskReplay({ record, home }: { record: Detail; home: string }) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<"fixed" | "behavioral">("behavioral");
  const rows = record.events.slice(0, step);
  const seen = new Set(rows.map((r) => r.tx_id));
  const triggered = record.evidence.every((id) => seen.has(id));
  const external = new Set(
    rows.flatMap((r) => [r.from_bank, r.to_bank]).filter((b) => b !== home),
  );
  const a = record.attribution;
  return (
    <section className="space-y-3 border-l-4 border-teal-700 bg-white p-5">
      <h2 className="text-xl font-semibold">Case detail · Event replay</h2>
      <p>
        {record.account[1]} · {record.id} · UTC
      </p>
      <label>
        Review policy{" "}
        <select
          value={mode}
          className={btn}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="fixed">V1 · 65% pass-through</option>
          <option value="behavioral">
            V2 · pass-through and unusual fan-in
          </option>
        </select>
      </label>
      <div className="flex gap-2 flex-wrap items-center">
        <button
          className={btn}
          disabled={!step}
          onClick={() => setStep(step - 1)}
        >
          Previous
        </button>
        <button
          className={btn}
          disabled={step === record.events.length}
          onClick={() => setStep(step + 1)}
        >
          Next
        </button>
        <button className={btn} disabled={!step} onClick={() => setStep(0)}>
          Restart
        </button>
        <span>{step} records linked</span>
      </div>
      <div aria-live="polite">
        <strong>
          {triggered && record[mode]
            ? "Open for human review"
            : "Below review threshold"}
        </strong>
        {triggered && (
          <>
            <p>
              At {clock(record.observed_at)}, {record.seed} brought onward
              payments to {pct(record.ratio)} of visible receipts in 30 minutes.{" "}
              {record.profile.burst_senders} recent senders.{" "}
              {record.profile.fan_in_z === null
                ? "Insufficient baseline history."
                : "Fan-in deviation " +
                  record.profile.fan_in_z.toFixed(2) +
                  " standard deviations (threshold above 3)."}
            </p>
            <p>Evidence · {record.evidence.join(", ")}</p>
            <p>
              Prior history · {record.profile.history_days} complete reference
              days, {record.profile.rolling_30d_inflow_count} inbound records,{" "}
              {record.profile.unique_counterparties_7d} counterparties in 7
              days.
            </p>
          </>
        )}
      </div>
      {Array.from(external).map((bank) => (
        <p key={bank}>
          <b>{bank}</b> ·{" "}
          {rows.some((r) => r.source_bank === bank)
            ? "PARTNER_RESPONSE_RECEIVED · Only disclosed records visible"
            : "EXTERNAL_UNOBSERVED · Awaiting partner records"}
        </p>
      ))}
      {triggered && a && (
        <div className="border p-3">
          <h3 className="font-semibold">Funds mixing uncertainty</h3>
          <p>
            Possible share of this debit from {record.attribution_source} ·{" "}
            {a.status === "UNCOMPUTABLE"
              ? "Not computable"
              : pctSpan(a.min_tainted_share, a.max_tainted_share)}
          </p>
          {a.max_tainted_share !== null && (
            <meter
              aria-label="Maximum attributable share"
              min={0}
              max={1}
              value={a.max_tainted_share}
            />
          )}
          <p>
            Same-currency prior movements · {a.known_prior_debit_count} debit(s)
            totaling {a.known_prior_debit_amount} {a.currency};{" "}
            {a.known_prior_credit_count} later credit(s) totaling{" "}
            {a.known_prior_credit_amount} {a.currency}.
          </p>
          {a.estimate_status === "AMBIGUOUS_EQUAL_EVENT_TIME" ? (
            <p>{a.reason} The bounds remain conservative; FIFO and pro-rata
              estimates are withheld rather than inventing an order.</p>
          ) : a.status === "UNCOMPUTABLE" ? (
            <p>Attribution unavailable: {a.reason}. No ownership conclusion is implied.</p>
          ) : (
            <p>
              FIFO {pct(a.fifo_share)} · Pro rata {pct(a.pro_rata_share)} under
              the minimum assumed opening balance of {a.assumed_opening}{" "}
              {a.currency}. {a.estimate_assumption} The actual opening balance
              and completeness of the visible ledger are unknown.
            </p>
          )}
          <p className="text-sm text-slate-600">{a.bounds_basis}</p>
        </div>
      )}
      <ol className="divide-y">
        {rows.map((r) => (
          <li className="py-2 break-all" key={r.tx_id}>
            <strong>{r.tx_id}</strong> · {r.amount} {r.currency} · {r.from_bank}
            /{r.from_account} → {r.to_bank}/{r.to_account}
            <p>
              Source {r.source_bank} · Occurred {clock(r.event_time)} · Source
              observed {clock(r.source_observed_at)} · Received {clock(r.observed_at)}
              {r.linked_at !== r.observed_at && " · Linked " + clock(r.linked_at)}
            </p>
            {r.link_depth > 0 && (
              <p className="text-sm text-slate-600">
                {r.link_direction} path · {r.link_depth} hop(s) · {r.link_path.join(" → ")}
              </p>
            )}
          </li>
        ))}
      </ol>
      {step === record.events.length && (
        <section className="border bg-white p-3 space-y-2">
          <h3 className="font-semibold">Disclosed trail boundaries</h3>
          {record.trail_boundaries.map((boundary) => (
            <p key={boundary.bank + boundary.account + boundary.currency}>
              <b>{boundary.bank}/{boundary.account}</b> · {boundary.currency} ·{" "}
              {boundary.status === "EXTERNAL_UNOBSERVED"
                ? "External trail ends here; no partner-sourced onward record is disclosed."
                : boundary.status === "DISCLOSED_TRAIL_END"
                  ? "End of the currently disclosed bank trail."
                  : "End of the available home-ledger trail."}
              {" "}Last record(s): {boundary.last_transaction_ids.join(", ")}
            </p>
          ))}
        </section>
      )}
      {step === record.events.length && (
        <div>
          <b>Completed replay</b>
          {record.cashouts.length ? (
            record.cashouts.map((c) => (
              <p key={c.id}>
                {c.id} · Cash-out {clock(c.event_time)} · Record received{" "}
                {clock(c.observed_at)}.{" "}
                {record[mode]
                  ? "First review " +
                    clock(record.observed_at) +
                    " · " +
                    Math.abs(c.lead_seconds) +
                    " seconds " +
                    (c.lead_seconds >= 0 ? "before" : "after") +
                    " cash-out."
                  : "This policy did not open a review."}
              </p>
            ))
          ) : (
            <p>No cash-out is present in the disclosed records.</p>
          )}
        </div>
      )}
    </section>
  );
}
export function LedgerDesk() {
  const [home, setHome] = useState("A"),
    [source, setSource] = useState("A"),
    [received, setReceived] = useState("");
  const [file, setFile] = useState<File>(),
    [queue, setQueue] = useState<Queue>({ cases: [], audit: [] });
  const [detail, setDetail] = useState<Detail>(),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [policy, setPolicy] = useState<"fixed" | "behavioral">("behavioral");
  const [page, setPage] = useState(0);
  const refresh = async () => {
    setQueue(await ledgerRequest<Queue>({ op: "queue", home }));
    setPage(0);
  };
  useEffect(() => {
    let active = true;
    setDetail(undefined);
    setQueue({ cases: [], audit: [] });
    setNotice("");
    setPage(0);
    if (home.trim())
      ledgerRequest<Queue>({ op: "queue", home })
        .then((r) => {
          if (active) setQueue(r);
        })
        .catch((e) => {
          if (active) setNotice(String(e));
        });
    return () => {
      active = false;
    };
  }, [home]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function load(text: string, bank: string, time: string) {
    const receipt = await ledgerRequest<Receipt>({
      op: "import",
      home,
      source: bank,
      received: time,
      text,
    });
    await refresh();
    if (detail)
      setDetail(
        await ledgerRequest<Detail>({ op: "detail", home, id: detail.id }),
      );
    setNotice(
      receipt.accepted +
        " added · " +
        receipt.duplicates +
        " duplicates · " +
        receipt.out_of_scope +
        " outside source bank",
    );
  }
  async function example(part: "home" | "partner") {
    const res = await fetch("/examples/" + part + ".csv");
    if (!res.ok) throw new Error("Cannot load example");
    await load(
      await res.text(),
      part === "home" ? "A" : "B",
      part === "home" ? "" : "2025-05-08T17:44:00Z",
    );
  }
  const candidates = queue.cases.filter((c) => c[policy]);
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="space-y-6 max-w-5xl mx-auto p-5 sm:p-9">
        <a className="text-teal-800 underline" href="/">
          ← Investigation desk
        </a>
        <header>
          <h1 className="text-3xl font-bold">Ledger intake</h1>
          <p>
            {persistent
              ? "Local investigation database · Imports persist across sessions."
              : "Public demo · CSV processing runs in this browser tab. Reloading clears the ledger. The first load downloads the Python runtime."}
          </p>
        </header>
        <fieldset disabled={busy} className="space-y-4 border bg-white p-4">
          <legend className="font-semibold">Institution and source</legend>
          <div className="flex gap-3 flex-wrap">
            <label>
              Home bank{" "}
              <input
                className={btn}
                value={home}
                onChange={(e) => setHome(e.target.value)}
              />
            </label>
            <label>
              Source bank{" "}
              <input
                className={btn}
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
          </div>
          {source !== home && (
            <label className="block">
              Partner response received (ISO timestamp with UTC offset){" "}
              <input
                className={btn}
                value={received}
                placeholder="2025-05-08T17:44:00Z"
                onChange={(e) => setReceived(e.target.value)}
              />
            </label>
          )}
          <label
            className="block border-2 border-dashed p-4"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              setFile(e.dataTransfer.files[0]);
            }}
          >
            Drop a ledger CSV or{" "}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0])}
            />
          </label>
          <p>
            Canonical ledger or IBM HI-Small CSV · up to 10,000 rows and 8 MB.
            For IBM use an exact bank code from the file.
          </p>
          <button
            className={btn}
            disabled={
              !file || !home || !source || (source !== home && !received)
            }
            onClick={() =>
              run(async () => {
                if (file!.size > 8000000) throw new Error("File exceeds 8 MB");
                await load(await file!.text(), source, received);
              })
            }
          >
            Import {file?.name || "ledger"}
          </button>
          <div className="flex gap-2 flex-wrap">
            <button
              className={btn}
              disabled={home !== "A"}
              onClick={() => run(() => example("home"))}
            >
              Load fictional bank A example
            </button>
            <button
              className={btn}
              disabled={home !== "A"}
              onClick={() => run(() => example("partner"))}
            >
              Add fictional bank B response
            </button>
          </div>
        </fieldset>
        <p role="status">{busy ? "Processing…" : notice}</p>
        <section className="space-y-2">
          <h2 className="text-xl font-semibold">Discovered cases</h2>
          <label>
            Queue policy{" "}
            <select
              className={btn}
              value={policy}
              onChange={(e) => {
                setPolicy(e.target.value as typeof policy);
                setPage(0);
              }}
            >
              <option value="behavioral">V2 · behavioral</option>
              <option value="fixed">V1 · fixed</option>
            </select>
          </label>
          <p>
            {candidates.length}{" "}
            {candidates.length === 1
              ? "candidate qualifies"
              : "candidates qualify"}{" "}
            for review.
          </p>
          <div className="divide-y bg-white">
            {candidates.slice(page * 20, page * 20 + 20).map((c) => (
              <button
                disabled={busy}
                className="block text-left w-full p-2 hover:bg-teal-50 break-all"
                key={c.id}
                onClick={() =>
                  run(async () =>
                    setDetail(
                      await ledgerRequest<Detail>({
                        op: "detail",
                        home,
                        id: c.id,
                      }),
                    ),
                  )
                }
              >
                <b>{c.account[1]}</b> · {c.seed} · {clock(c.observed_at)} ·{" "}
                {pct(c.ratio)} onward
              </button>
            ))}
          </div>
          {candidates.length > 20 && (
            <div>
              <button
                className={btn}
                disabled={!page}
                onClick={() => setPage(page - 1)}
              >
                Previous page
              </button>{" "}
              <button
                className={btn}
                disabled={(page + 1) * 20 >= candidates.length}
                onClick={() => setPage(page + 1)}
              >
                Next page
              </button>
            </div>
          )}
        </section>
        {detail && (
          <DeskReplay
            key={detail.id + "-" + detail.events.length}
            record={detail}
            home={home}
          />
        )}
        <section>
          <h2 className="font-semibold">Import history</h2>
          {queue.audit.map((r, i) => (
            <p key={i}>
              {r.source_bank} · {r.accepted} records ·{" "}
              {r.partner_received_at
                ? clock(r.partner_received_at)
                : "Home ledger"}
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
