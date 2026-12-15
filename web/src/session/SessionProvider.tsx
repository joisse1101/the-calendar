import type { DeviceSession } from "@calendar/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { onDeviceRefused, requestDeviceSession } from "../api/client";
import { ApiError } from "../api/errors";
import { BlockedScreen, LoadingScreen, UnreachableScreen, WaitingScreen, WelcomeScreen } from "./GateScreens";
import { SessionContext, type RegisteredState, type Session } from "./SessionContext";

/** How often a waiting or blocked device asks again. */
export const POLL_MS = 5_000;
/** How long "Registered as ..." stays before the calendar opens. */
export const WELCOME_MS = 2_000;

type Gate =
  | { status: "loading" }
  | { status: "failed"; isRateLimited: boolean }
  | { status: "pending"; code: string; isNewCode: boolean }
  | { status: "blocked" }
  | (RegisteredState & { isWelcome: boolean });

function gateAfterAnswer(previous: Gate, answer: DeviceSession): Gate {
  if (answer.status === "blocked") return { status: "blocked" };
  if (answer.status === "pending") {
    const isNewCode = previous.status === "pending" && (previous.isNewCode || previous.code !== answer.code);
    return { status: "pending", code: answer.code, isNewCode };
  }
  // Only a device that was showing its code is welcomed; an enabled or reloaded one just opens.
  const isWelcome = previous.status === "pending" || (previous.status === "registered" && previous.isWelcome);
  return { ...answer, isWelcome };
}

/** A failed request changes nothing once the state is known; before that the page says so. */
function gateAfterFailure(previous: Gate, error: unknown): Gate {
  if (previous.status !== "loading" && previous.status !== "failed") return previous;
  return { status: "failed", isRateLimited: error instanceof ApiError && error.isRateLimited };
}

/**
 * Asks for this device's state and renders `children` only when it is registered, so that nothing
 * of the calendar mounts, or calls the server, on a waiting or blocked device.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [gate, setGate] = useState<Gate>({ status: "loading" });
  // One request at a time: a second one without a cookie would make a second device. It also
  // means answers cannot overtake each other.
  const isAsking = useRef(false);
  // Set when something changed while a request was on its way, whose answer may not show it yet.
  const isAnswerStale = useRef(false);

  const ask = useCallback(async () => {
    if (isAsking.current) return;
    isAsking.current = true;
    do {
      isAnswerStale.current = false;
      try {
        const answer = await requestDeviceSession();
        setGate((previous) => gateAfterAnswer(previous, answer));
      } catch (error: unknown) {
        setGate((previous) => gateAfterFailure(previous, error));
      }
    } while (isAnswerStale.current);
    isAsking.current = false;
  }, []);

  /** Asks because something changed, so a request already on its way is followed by another. */
  const askAfterChange = useCallback(() => {
    isAnswerStale.current = true;
    void ask();
  }, [ask]);

  /** Takes a registered state the caller got from the server, with no welcome screen. */
  const update = useCallback((state: RegisteredState) => {
    setGate({ ...state, isWelcome: false });
  }, []);

  useEffect(() => {
    // A refusal is news of a change: the request on its way may have been answered before it.
    // This cannot loop, as the state request is never refused.
    const stop = onDeviceRefused(askAfterChange);
    void ask();
    return stop;
  }, [ask, askAfterChange]);

  const isWaiting = gate.status === "pending" || gate.status === "blocked";
  useEffect(() => {
    if (!isWaiting) return;
    const timer = window.setInterval(() => void ask(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [isWaiting, ask]);

  const isWelcome = gate.status === "registered" && gate.isWelcome;
  useEffect(() => {
    if (!isWelcome) return;
    const timer = window.setTimeout(
      () => setGate((previous) => (previous.status === "registered" ? { ...previous, isWelcome: false } : previous)),
      WELCOME_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isWelcome]);

  const session = useMemo<Session | undefined>(() => {
    if (gate.status !== "registered") return undefined;
    const { nameId, name, isAdmin, names } = gate;
    return { nameId, name, isAdmin, names, refresh: askAfterChange, update };
  }, [gate, askAfterChange, update]);

  if (gate.status === "loading") return <LoadingScreen />;
  if (gate.status === "failed") {
    return <UnreachableScreen isRateLimited={gate.isRateLimited} onRetry={() => void ask()} />;
  }
  if (gate.status === "pending") return <WaitingScreen code={gate.code} isNewCode={gate.isNewCode} />;
  if (gate.status === "blocked") return <BlockedScreen />;
  if (gate.isWelcome) return <WelcomeScreen name={gate.name} />;
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
