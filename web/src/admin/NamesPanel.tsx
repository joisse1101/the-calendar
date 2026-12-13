import type { AdminDevice, AdminName } from "@calendar/shared";
import { useId } from "react";
import { Button, EditorBadge, Switch } from "../components";
import { formatLastSeen } from "../lib/changeTime";

export function countDevices(count: number): string {
  if (count === 0) return "No devices";
  return count === 1 ? "1 device" : `${count} devices`;
}

export interface NameActions {
  onSetAdmin: (name: AdminName, isAdmin: boolean) => void;
  onDisable: (name: AdminName) => void;
  onEnable: (name: AdminName) => void;
  onRemoveDevice: (device: AdminDevice, owner: AdminName) => void;
}

interface NameRowProps extends NameActions {
  entry: AdminName;
  /** The admin's own name: it cannot be disabled and keeps its admin right. */
  isOwn: boolean;
}

function NameRow({ entry, isOwn, onSetAdmin, onDisable, onEnable, onRemoveDevice }: NameRowProps) {
  const { name, isAdmin, isDisabled, devices } = entry;
  return (
    <li className="admin-person">
      <div className="admin-person__row" role="group" aria-label={name}>
        <EditorBadge name={name} />
        <div className="admin-person__fill">
          <div>
            <strong>{name}</strong>
            {isOwn && <span className="admin-tag">You</span>}
            {isDisabled && <span className="admin-tag admin-tag--off">Disabled</span>}
          </div>
          <div className="admin-person__meta">
            {countDevices(devices.length)}
            {isOwn && ". Another admin sets your access."}
          </div>
        </div>
        <div className="admin-person__controls">
          <Switch label="Admin" checked={isAdmin} disabled={isOwn} onChange={(checked) => onSetAdmin(entry, checked)} />
          <div className="admin-person__action">
            {!isOwn && !isDisabled && (
              <Button variant="danger" aria-label={`Disable ${name}`} onClick={() => onDisable(entry)}>
                Disable
              </Button>
            )}
            {isDisabled && (
              <Button aria-label={`Enable ${name}`} onClick={() => onEnable(entry)}>
                Enable
              </Button>
            )}
          </div>
        </div>
      </div>
      <ul className="admin-devices" aria-label={`Devices of ${name}`}>
        {devices.map((device) => (
          <li key={device.id} className="admin-devices__row">
            <div className="admin-person__fill">
              <div>
                {device.label}
                {isDisabled && <span className="admin-tag admin-tag--off">Blocked</span>}
              </div>
              <div className="admin-person__meta">Last seen: {formatLastSeen(device.lastSeenAt)}</div>
            </div>
            <Button
              className="admin-devices__remove"
              aria-label={`Remove ${device.label}`}
              onClick={() => onRemoveDevice(device, entry)}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </li>
  );
}

export interface NamesPanelProps extends NameActions {
  names: AdminName[];
  ownName: string;
}

/** Every name with its admin right, whether it is disabled and its devices. */
export function NamesPanel({ names, ownName, ...actions }: NamesPanelProps) {
  const titleId = useId();
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <h2 id={titleId} className="admin-panel__title">
        Names and devices
      </h2>
      <p className="admin-panel__lede">
        Disabling a name blocks every device under it. Removing a device sends it back to the code screen.
      </p>
      <ul className="admin-names">
        {names.map((entry) => (
          <NameRow key={entry.id} entry={entry} isOwn={entry.name === ownName} {...actions} />
        ))}
      </ul>
    </section>
  );
}
