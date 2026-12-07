import { useEffect, useState } from "react";
import { incoming, replayAt, type RecordReceived } from "../utils/eventReplay";
import type { CaseNormalizedEvidenceBundle } from "../services/scrnApi";
import { formatInrMinor } from "../utils/scrnLogic";

import { ledgerRequest } from "../services/ledgerClient";
import type { Candidate } from "./LedgerDesk";

function ComparePolicies({ records }: { records: RecordReceived[] }) {
  const [mode, setMode] = useState<"fixed" | "behavioral">("fixed");
  const [result, setResult] = useState<{
    input: string;
    cases: Candidate[];
    error?: string;
  }>();
  const lines = records
    .filter((r) => r.kind === "transfer")
    .map((r) =>
      [
        r.id,
        r.event_time,
        r.observed_at,
        "Fixture",
        r.from_account_id,
        "Fixture",
        r.to_account_id,
        (r.amount_minor / 100).toFixed(2),
        "INR",
        "transfer",
        "transfer",
      ]
        .map((field) => '"' + field.replaceAll('"', '""') + '"')
        .join(","),
    );
  const csv = [
    "tx_id,event_time,observed_at,from_bank,from_account,to_bank,to_account,amount,currency,payment_rail,channel",
    ...lines,
  ].join("\n");
  useEffect(() => {
    let active = true;
    ledgerRequest<Candidate[]>({ op: "compare", home: "Fixture", text: csv })
      .then((cases) => {
        if (active) setResult({ input: csv, cases });
      })
      .catch((e) => {
        if (active) setResult({ input: csv, cases: [], error: String(e) });
      });
    return () => {
      active = false;
    };
  }, [csv]);
  const current = result?.input === csv ? result : undefined;
  const match = current?.cases.find((c) => c[mode]);
  return (
    <div className="border p-3">
      <label>
        Ledger policy{" "}
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as typeof mode)}
        >
          <option value="fixed">V1 · 65% in 30 minutes</option>
          <option value="behavioral">
            V2 · unusual fan-in plus pass-through
          </option>
        </select>
      </label>
      <p aria-live="polite">
        {!current
          ? "Calculating…"
          : current.error
            ? current.error
            : match
              ? "Human review · " + match.evidence.join(", ")
              : mode === "behavioral" &&
                  current.cases.some((c) => c.profile.fan_in_z === null)
                ? "Insufficient prior days to assess a change in behavior."
                : "No qualifying debit among visible transfers."}
      </p>
      <a className="text-blue-700 underline" href="/ingest">
        Compare a merchant and a dormant account with historical records
      </a>
    </div>
  );
}

function label(r: RecordReceived) {
  if (r.kind === "report") return "Customer incident report · " + r.account_id;
  if (r.kind === "withdrawal")
    return (
      r.status +
      " withdrawal · " +
      r.account_id +
      " · " +
      formatInrMinor(r.amount_minor)
    );
  return (
    r.from_account_id +
    " → " +
    r.to_account_id +
    " · " +
    formatInrMinor(r.amount_minor)
  );
}

export function EventReplay({
  bundle,
  close,
}: {
  bundle: CaseNormalizedEvidenceBundle;
  close: () => void;
}) {
  const [compare, setCompare] = useState(false);
  const [step, setStep] = useState(0);
  const records = incoming(
    bundle.transactions,
    bundle.cashOuts,
    bundle.incidentReports,
  );
  const { visible, current, first, comparison } = replayAt(records, step);
  const button =
    "border border-slate-300 rounded-md px-3 py-2 disabled:opacity-40";
  return (
    <section className="space-y-5">
      <button onClick={close} className="text-blue-700">
        ← Case detail
      </button>
      <h1 className="text-2xl font-bold">
        Event replay · {bundle.caseItem.id}
      </h1>
      <p>
        Advance one received record at a time. All times are UTC. Simultaneous
        arrivals are ordered by record ID.
      </p>
      <div className="flex flex-wrap gap-3 items-center">
        <button
          className={button}
          disabled={!step}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Previous
        </button>
        <button
          className={button}
          disabled={step >= records.length}
          onClick={() => setStep((s) => Math.min(records.length, s + 1))}
        >
          Next
        </button>
        <button className={button} disabled={!step} onClick={() => setStep(0)}>
          Restart
        </button>
        <span>{visible.length} records received</span>
      </div>
      <div className="border bg-white p-4 space-y-1" aria-live="polite">
        <h2 className="font-semibold">{current.priority}</h2>
        <p>{current.reason}</p>
        <p>Supporting records · {current.ids.join(", ") || "None"}</p>
        {first && (
          <p>
            First qualified for human review at {first.record.observed_at} on
            receipt of <strong>{first.record.id}</strong>.{" "}
            {first.decision.reason} Evidence · {first.decision.ids.join(", ")}
          </p>
        )}
      </div>
      <button
        className={button}
        onClick={() => setCompare(!compare)}
        aria-expanded={compare}
      >
        Compare ledger policies
      </button>
      {compare && <ComparePolicies records={visible} />}
      <h2 className="font-semibold">Received evidence</h2>
      {!visible.length && <p>No records received.</p>}
      <ol className="divide-y border-slate-200">
        {visible.map((r) => (
          <li key={r.id} className="py-3">
            <strong>{r.id}</strong> · {label(r)}
            <p className="text-sm">
              Occurred {r.event_time} · Received {r.observed_at}
            </p>
          </li>
        ))}
      </ol>
      {comparison && (
        <section className="bg-white p-4 border space-y-2">
          <h2 className="font-semibold">Completed replay</h2>
          <p>
            {first
              ? "First qualified for review at " + first.record.observed_at
              : "No review threshold was crossed."}
          </p>
          {!comparison.length && (
            <p>No cash-out event occurred in this scenario.</p>
          )}
          {comparison.map(({ record, leadSeconds }) => (
            <p key={record.id}>
              {record.id} · {record.status} · Occurred {record.event_time} ·
              Received {record.observed_at}.{" "}
              {leadSeconds === null
                ? "No alert to compare."
                : leadSeconds === 0
                  ? "Review qualified at the event time."
                  : "Review qualified " +
                    Math.abs(leadSeconds) +
                    " seconds " +
                    (leadSeconds > 0 ? "before" : "after") +
                    " the cash-out event."}
            </p>
          ))}
        </section>
      )}
    </section>
  );
}
