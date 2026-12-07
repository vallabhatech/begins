export const persistent = import.meta.env.VITE_SCRN_API === "1";
type Request = {
  op: "import" | "queue" | "detail" | "compare";
  home: string;
  source?: string;
  received?: string;
  text?: string;
  id?: string;
};
let worker: Worker | undefined;
let sequence: Promise<unknown> = Promise.resolve();
export function ledgerRequest<T>(request: Request): Promise<T> {
  if (!persistent) {
    const run = () =>
      new Promise<T>((resolve, reject) => {
        worker ??= new Worker(new URL("./ledgerWorker.ts", import.meta.url), {
          type: "module",
        });
        worker.onmessage = ({ data }) =>
          data.error ? reject(new Error(data.error)) : resolve(data.value);
        worker.onerror = (event) => {
          worker?.terminate();
          worker = undefined;
          reject(new Error(event.message));
        };
        worker.postMessage(request);
      });
    const next = sequence.then(run, run);
    sequence = next;
    return next;
  }
  const query = new URLSearchParams({ home: request.home });
  let path = "/api/discovery";
  let init: RequestInit = {};
  if (request.op === "import") {
    query.set("source", request.source!);
    query.set("received_at", request.received || "");
    path = "/api/ingest/csv";
    init = {
      method: "POST",
      headers: { "Content-Type": "text/csv" },
      body: request.text,
    };
  } else if (request.op === "compare") {
    path = "/api/discovery-compare";
    init = {
      method: "POST",
      headers: { "Content-Type": "text/csv" },
      body: request.text,
    };
  } else if (request.op === "detail")
    path += "/" + encodeURIComponent(request.id!);
  return fetch(path + "?" + query, init).then(async (r) => {
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail || String(r.status));
    return data;
  });
}
