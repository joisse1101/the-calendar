import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PageShell } from "./components";
import { CalendarApp } from "./editing/CalendarApp";
import { EditorPicker } from "./editing/EditorPicker";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PageShell title="Calendar" editingAs={<EditorPicker />}>
      <CalendarApp />
    </PageShell>
  </StrictMode>,
);
