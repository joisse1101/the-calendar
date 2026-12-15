import type { AdminName } from "@calendar/shared";
import { useId, useState, type MouseEvent, type ReactNode } from "react";
import { updateName } from "../api/client";
import { Button, OfflineBanner, ViewSelector, type SelectorOption } from "../components";
import { CalendarIcon, PlusIcon } from "../components/icons";
import { useViewport } from "../hooks/useViewport";
import { useSession } from "../session/SessionContext";
import { ProfileControl } from "../settings/ProfileControl";
import { AddNameForm } from "./AddNameForm";
import { ConfirmChange, type Question } from "./ConfirmChange";
import { failureText, RATE_LIMITED_TEXT } from "./failureText";
import { LogPanel } from "./LogPanel";
import { NamesPanel } from "./NamesPanel";
import { RegisterDeviceForm } from "./RegisterDeviceForm";
import { useAdminOverview } from "./useAdminOverview";
import "../components/PageShell.css";
import "./AdminPage.css";

function ActionButtons({ onAddName, onRegister }: { onAddName: () => void; onRegister: () => void }) {
  return (
    <>
      <Button className="admin-actions__button" onClick={onAddName}>
        <PlusIcon />
        Add new name
      </Button>
      <Button variant="primary" className="admin-actions__button" onClick={onRegister}>
        <PlusIcon />
        Register a device
      </Button>
    </>
  );
}

type Tab = "names" | "actions" | "log";

const TABS: ReadonlyArray<SelectorOption<Tab>> = [
  { value: "names", label: "Names" },
  { value: "actions", label: "Actions" },
  { value: "log", label: "Log" },
];

/** The two actions as the Actions tab shows them. */
function ActionsPanel({ children }: { children: ReactNode }) {
  const titleId = useId();
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <h2 id={titleId} className="admin-panel__title">
        Actions
      </h2>
      <p className="admin-panel__lede">Add a person's name, or register a new device to one.</p>
      <div className="admin-actions">{children}</div>
    </section>
  );
}

/** The admin page: names and devices, the two actions that add to them, and the log of what admins did. */
export function AdminPage({ onBack }: { onBack: () => void }) {
  const { name: ownName } = useSession();
  const viewport = useViewport();
  const isPhone = viewport === "phone";
  const { overview, error, reload } = useAdminOverview();
  const [openForm, setOpenForm] = useState<"register" | "add" | undefined>();
  const [question, setQuestion] = useState<Question | undefined>();
  const [tab, setTab] = useState<Tab>("names");
  /** What was just registered. */
  const [done, setDone] = useState<string | undefined>();
  /** Why a change made without a dialog did not happen. */
  const [failure, setFailure] = useState<string | undefined>();

  function goBack(event: MouseEvent) {
    event.preventDefault();
    onBack();
  }

  function open(form: "register" | "add") {
    setDone(undefined);
    setFailure(undefined);
    setOpenForm(form);
  }

  function ask(next: Question) {
    setFailure(undefined);
    setQuestion(next);
  }

  function closeAndReload() {
    setOpenForm(undefined);
    setQuestion(undefined);
    reload();
  }

  async function change(entry: AdminName, update: { isAdmin: boolean } | { isDisabled: boolean }) {
    setFailure(undefined);
    try {
      await updateName(entry.id, update);
    } catch (caught: unknown) {
      setFailure(failureText(caught, `change ${entry.name}`));
    }
    reload();
  }

  const header = (
    <header className="page-shell__header">
      {!isPhone && (
        <div className="page-shell__brand">
          <CalendarIcon />
          <span>The Calendar</span>
        </div>
      )}
      <div className="page-shell__nav">
        <h1 className="page-shell__title">Admin</h1>
      </div>
      <div className="page-shell__spacer" />
      <a href="/" className="button admin-page__back" onClick={goBack}>
        {isPhone ? "Calendar" : "Back to calendar"}
      </a>
      {!isPhone && <ProfileControl />}
    </header>
  );

  const readError = error && (
    <div className="admin-page__read-error">
      {error.isNetworkFailure ? (
        <OfflineBanner onRetry={reload} />
      ) : (
        <div role="alert" className="admin-page__failure">
          <p>{error.isRateLimited ? RATE_LIMITED_TEXT : "Could not load the admin page."}</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      )}
    </div>
  );

  if (!overview) {
    return (
      <div className="page-shell admin-page">
        {header}
        <main className="admin-page__column">{readError || <p className="admin-page__status">Loading…</p>}</main>
      </div>
    );
  }

  const names = (
    <NamesPanel
      names={overview.names}
      ownName={ownName}
      onSetAdmin={(entry, isAdmin) => void change(entry, { isAdmin })}
      onEnable={(entry) => void change(entry, { isDisabled: false })}
      onDisable={(entry) => ask({ kind: "disable", name: entry })}
      onRemoveDevice={(device, owner) => ask({ kind: "remove", device, isOwn: owner.name === ownName })}
    />
  );
  const actions = <ActionButtons onAddName={() => open("add")} onRegister={() => open("register")} />;
  const doneMessage = done && (
    <p role="status" className="admin-page__done">
      {done}
    </p>
  );
  const messages = (
    <>
      {readError}
      {failure && (
        <p role="alert" className="admin-page__failure">
          {failure}
        </p>
      )}
    </>
  );

  const log = <LogPanel entries={overview.log} />;
  const wide = (
    <div className="admin-page__wide">
      <main className="admin-page__main">
        {messages}
        {names}
      </main>
      <aside className="admin-page__rail">
        <div className="admin-actions">
          {actions}
          {doneMessage}
        </div>
        {log}
      </aside>
    </div>
  );
  // Below 1024 px one part shows at a time.
  const tabbed = (
    <>
      <div className="admin-page__tabs">
        <ViewSelector label="Admin section" options={TABS} value={tab} onChange={setTab} />
      </div>
      <main className="admin-page__column">
        {messages}
        {doneMessage}
        {tab === "names" && names}
        {tab === "actions" && <ActionsPanel>{actions}</ActionsPanel>}
        {tab === "log" && log}
      </main>
    </>
  );

  return (
    <div className="page-shell admin-page">
      {header}
      {viewport === "desktop" ? wide : tabbed}
      {openForm === "register" && (
        <RegisterDeviceForm
          names={overview.names}
          onClose={() => setOpenForm(undefined)}
          onStale={reload}
          onRegistered={(message) => {
            setDone(message);
            closeAndReload();
          }}
        />
      )}
      {openForm === "add" && <AddNameForm onClose={() => setOpenForm(undefined)} onAdded={closeAndReload} />}
      {question && <ConfirmChange question={question} onCancel={() => setQuestion(undefined)} onDone={closeAndReload} />}
    </div>
  );
}
