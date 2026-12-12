import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PageShell } from "./components";
import { CalendarPage } from "./views/CalendarPage";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PageShell title="Calendar">
      <CalendarPage />
    </PageShell>
  </StrictMode>,
);
