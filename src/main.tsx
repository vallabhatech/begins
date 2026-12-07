import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

import { initializeWorkbench } from "./services/scrnApi";

const root = createRoot(document.getElementById("root")!);
if (location.pathname.replace(/\/$/, "") === "/ingest") {
  import("./components/LedgerDesk").then(({ LedgerDesk }) =>
    root.render(<LedgerDesk />),
  );
} else
  initializeWorkbench()
    .then(() => root.render(<App />))
    .catch(() =>
      root.render(
        <p>
          Cannot reach the investigation API. Restart the local stack and
          reload.
        </p>,
      ),
    );
