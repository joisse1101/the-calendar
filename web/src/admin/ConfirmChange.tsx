import type { AdminDevice, AdminName } from "@calendar/shared";
import { useState } from "react";
import { removeDevice, updateName } from "../api/client";
import { ApiError } from "../api/errors";
import { ConfirmDialog } from "../components";
import { failureText } from "./failureText";
import { countDevices } from "./NamesPanel";

/** A change that waits for the admin to confirm it. */
export type Question =
  | { kind: "disable"; name: AdminName }
  | { kind: "remove"; device: AdminDevice; isOwn: boolean };

interface Wording {
  title: string;
  message: string;
  confirmLabel: string;
  busyText: string;
  /** Completes "Couldn't ..." when the change fails. */
  action: string;
}

function wordingFor(question: Question): Wording {
  if (question.kind === "disable") {
    const { name, devices } = question.name;
    return {
      title: `Disable ${name}?`,
      message:
        devices.length === 0
          ? "This name has no devices. No new device can be registered to it until you enable it again."
          : `${countDevices(devices.length)} under this name will be blocked straight away. You can enable the name again later.`,
      confirmLabel: "Disable name",
      busyText: "Disabling…",
      action: `disable ${name}`,
    };
  }
  const { label } = question.device;
  const ownNote = question.isOwn ? " If you are using it now, you will need another admin to register it." : "";
  return {
    title: `Remove ${label}?`,
    message: `It goes back to the security code screen and has to be registered again.${ownNote}`,
    confirmLabel: "Remove device",
    busyText: "Removing…",
    action: `remove ${label}`,
  };
}

async function carryOut(question: Question): Promise<void> {
  if (question.kind === "disable") {
    await updateName(question.name.id, { isDisabled: true });
    return;
  }
  try {
    await removeDevice(question.device.id);
  } catch (error: unknown) {
    // Another admin removed it first, which is what was asked for.
    if (!(error instanceof ApiError && error.code === "not_found")) throw error;
  }
}

export interface ConfirmChangeProps {
  question: Question;
  onCancel: () => void;
  onDone: () => void;
}

/** Asks before disabling a name or removing a device, and stays open with a message on failure. */
export function ConfirmChange({ question, onCancel, onDone }: ConfirmChangeProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const { action, ...wording } = wordingFor(question);

  async function confirm() {
    if (isBusy) return;
    setError(undefined);
    setIsBusy(true);
    try {
      await carryOut(question);
      onDone();
    } catch (failure: unknown) {
      setError(failureText(failure, action));
      setIsBusy(false);
    }
  }

  return (
    <ConfirmDialog
      open
      destructive
      {...wording}
      cancelLabel="Cancel"
      busy={isBusy}
      error={error}
      onConfirm={confirm}
      onCancel={onCancel}
    />
  );
}
