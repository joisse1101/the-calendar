import type { AdminAction, AdminLogEntry, ChangeAction } from "@calendar/shared";
import { useId } from "react";
import { EditorBadge } from "../components";
import { formatChangeTime } from "../lib/changeTime";
import { firstName } from "../lib/people";
import "../editing/ChangeList.css";

interface Wording {
  verb: string;
  /** Which of the change log's colours the verb takes. */
  colour: ChangeAction;
  /** Words between the verb and the target. */
  lead?: string;
}

const WORDING: Record<AdminAction, Wording> = {
  name_added: { verb: "added", colour: "added", lead: "the name " },
  name_disabled: { verb: "disabled", colour: "removed" },
  name_enabled: { verb: "enabled", colour: "added" },
  admin_given: { verb: "gave admin to", colour: "edited" },
  admin_removed: { verb: "took admin from", colour: "edited" },
  device_registered: { verb: "registered", colour: "added" },
  device_removed: { verb: "removed", colour: "removed", lead: "the device " },
  name_renamed: { verb: "renamed", colour: "edited" },
};

/** What admins did, newest first (the order the server gives). */
export function LogPanel({ entries }: { entries: AdminLogEntry[] }) {
  const titleId = useId();
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <h2 id={titleId} className="admin-panel__title">
        Admin log
      </h2>
      <p className="admin-panel__lede">Every action taken on this page, newest first.</p>
      {entries.length === 0 ? (
        <p className="change-list__status change-list__status--empty">
          No admin actions yet. Registering a device or changing a name shows up here.
        </p>
      ) : (
        <ol className="change-list admin-log">
          {entries.map((entry) => {
            const { verb, colour, lead = "" } = WORDING[entry.action];
            return (
              <li key={entry.id} className="change-list__item">
                <EditorBadge name={entry.actor} size="sm" />
                <div className="change-list__body">
                  <span>
                    <strong>{firstName(entry.actor)}</strong>{" "}
                    <span className={`change-list__verb change-list__verb--${colour}`}>{verb}</span> {lead}
                    {entry.target}
                  </span>
                  <time className="change-list__time" dateTime={entry.at}>
                    {formatChangeTime(entry.at)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
