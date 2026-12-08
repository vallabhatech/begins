import ledger from "../../backend/services/ledger.py?raw";
import assembler from "../../backend/services/case_assembler.py?raw";
import discovery from "../../backend/services/discovery.py?raw";

const indexURL = new URL("/runtime/pyodide-0.27.7/",self.location.origin).href;
async function start() {
  const { loadPyodide } = await import(
    /* @vite-ignore */ indexURL + "pyodide.mjs"
  );
  const py = await loadPyodide({ indexURL });
  py.FS.mkdirTree("/home/pyodide/backend/services");
  for (const [path, contents] of Object.entries({
    __init__: "",
    "services/__init__": "",
    "services/ledger": ledger,
    "services/case_assembler": assembler,
    "services/discovery": discovery,
  }))
    py.FS.writeFile("/home/pyodide/backend/" + path + ".py", contents);
  py.runPython(`
import json
from backend.services.discovery import collect, discover, detail
workspaces = {}
def dispatch(q):
    home = q["home"]
    events, cases, audit = workspaces.get(home, ([], [], []))
    if q["op"] == "compare":
        rows,_ = collect([], q["text"], home, home, "")
        return discover(rows,home)[0]
    if q["op"] == "import":
        new, receipt = collect(events, q["text"], home, q["source"], q["received"])
        if new:
            new_cases, _ = discover(
                events + new,
                home,
                candidate_ids={event["tx_id"] for event in new},
            )
            known_case_ids = {case["id"] for case in cases}
            cases.extend(
                case for case in new_cases if case["id"] not in known_case_ids
            )
            cases.sort(
                key=lambda case: (-case["score"], case["observed_at"], case["seed"])
            )
            events = events + new
            workspaces[home] = (events, cases, audit + [receipt])
        return receipt
    if q["op"] == "detail":
        case = next(c for c in cases if c["id"] == q["id"])
        return detail(events, home, case)
    return {"cases": cases, "audit": audit}
`);
  return py;
}
let runtime: ReturnType<typeof start> | undefined;
self.onmessage = async ({ data }) => {
  try {
    const py = await (runtime ??= start().catch((error) => {
      runtime = undefined;
      throw error;
    }));
    py.globals.set("request_json", JSON.stringify(data));
    self.postMessage({
      value: JSON.parse(
        py.runPython("json.dumps(dispatch(json.loads(request_json)))"),
      ),
    });
  } catch (error) {
    self.postMessage({
      error: String(error).split("\n").filter(Boolean).at(-1),
    });
  }
};
