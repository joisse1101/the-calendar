import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CalendarApp } from "./editing/CalendarApp";
import { SessionProvider } from "./session/SessionProvider";
import "./styles/tokens.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SessionProvider>
      <CalendarApp />
    </SessionProvider>
  </StrictMode>,
);
