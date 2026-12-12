import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CalendarApp } from "./editing/CalendarApp";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CalendarApp />
  </StrictMode>,
);
