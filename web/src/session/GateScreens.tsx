import type { ReactNode } from "react";
import { Button } from "../components/Button";
import { CalendarIcon } from "../components/icons";
import { OfflineBanner } from "../components/OfflineBanner";
import "./GateScreens.css";

const CODE_GROUP_LENGTH = 3;

/** The centred page a device sees instead of the calendar. */
function Gate({ banner, children }: { banner?: ReactNode; children: ReactNode }) {
  return (
    <div className="gate">
      {banner}
      <main className="gate__body">{children}</main>
    </div>
  );
}

function Card({ children }: { children?: ReactNode }) {
  return (
    <div className="gate__card">
      <div className="gate__brand">
        <CalendarIcon />
        <span>The Calendar</span>
      </div>
      {children}
    </div>
  );
}

/** Shows while the first answer is on its way: the wordmark only. */
export function LoadingScreen() {
  return (
    <Gate>
      <Card />
    </Gate>
  );
}

/** The first request failed, so there is no state to show yet. */
export function UnreachableScreen({ isRateLimited, onRetry }: { isRateLimited: boolean; onRetry: () => void }) {
  if (isRateLimited) {
    return (
      <Gate>
        <Card>
          <p role="alert">Too many requests. Try again shortly.</p>
          <Button onClick={onRetry}>Try again</Button>
        </Card>
      </Gate>
    );
  }
  return (
    <Gate banner={<OfflineBanner onRetry={onRetry} />}>
      <Card />
    </Gate>
  );
}

export function WaitingScreen({ code, isNewCode }: { code: string; isNewCode: boolean }) {
  const groups = [code.slice(0, CODE_GROUP_LENGTH), code.slice(CODE_GROUP_LENGTH)];
  // Spaced out, so a screen reader says the characters one by one.
  const spoken = groups.map((group) => Array.from(group).join(" ")).join(", ");
  return (
    <Gate>
      <Card>
        <h1 className="gate__title">This device isn't registered</h1>
        <p>Give this code to your calendar admin.</p>
        <p className="gate__code">
          <span aria-hidden="true">{groups.join("-")}</span>
          <span className="gate__spoken">Security code {spoken}</span>
        </p>
        {isNewCode && <p className="gate__muted">New code</p>}
        <p className="gate__muted">
          This page opens the calendar by itself once the admin registers this device. The code is replaced every 10
          minutes.
        </p>
        <p className="gate__waiting" role="status">
          <span className="gate__pulse" aria-hidden="true" />
          Waiting for the admin
        </p>
      </Card>
    </Gate>
  );
}

export function BlockedScreen() {
  return (
    <Gate>
      <Card>
        <h1 className="gate__title">This device can't be used</h1>
        <p>The name on this device has been disabled. Ask your calendar admin to turn it back on.</p>
      </Card>
    </Gate>
  );
}

export function WelcomeScreen({ name }: { name: string }) {
  return (
    <Gate>
      <p className="gate__welcome" role="status">
        Registered as {name}. Opening the calendar.
      </p>
    </Gate>
  );
}
