import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PageShell } from "./components";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PageShell title="Calendar">
      <p>The calendar views will appear here.</p>
    </PageShell>
  </StrictMode>,
);
