import type { CalendarEvent } from "@calendar/shared";
import { useMemo, useRef, useState } from "react";
import { TabBar } from "../components";
import { ConnectionProvider } from "../hooks/useConnection";
import { useChangeLog } from "../hooks/useChangeLog";
import { useViewport } from "../hooks/useViewport";
import { useRoute } from "../routing/useRoute";
import { readQuery, writeQuery } from "../routing/queryState";
import { CalendarPage, type CalendarPageHandle, type CalendarPageProps } from "../views/CalendarPage";
import { ChangesBoard } from "./ChangesBoard";
import { DeleteDialog } from "./DeleteDialog";
import { EventForm } from "./EventForm";
import { RecentChanges } from "./RecentChanges";
import "./CalendarApp.css";

/** Entries the app keeps so the panel and the last editor of each event come from one fetch. */
const LOG_LIMIT = 50;

type OpenForm = { mode: "new"; date: Date } | { mode: "edit"; event: CalendarEvent };

/** The calendar with its event form: add and select open the form, a save closes it and reloads the view. */
export function CalendarApp(pageProps: Omit<CalendarPageProps, "onAddEvent" | "onSelectEvent" | "lastEditors" | "onViewChange" | "ref">) {
  return (
    <ConnectionProvider>
      <CalendarAppBody {...pageProps} />
    </ConnectionProvider>
  );
}

function CalendarAppBody(pageProps: Omit<CalendarPageProps, "onAddEvent" | "onSelectEvent" | "lastEditors" | "onViewChange" | "ref">) {
  const { route, navigate } = useRoute();
  const isPhone = useViewport() === "phone";
  const boardOpen = route === "changes";
  // The query string supplies the date and view on first render and on reload; props win when given.
  const [initial] = useState(() => readQuery());
  const pageRef = useRef<CalendarPageHandle>(null);
  const [openForm, setOpenForm] = useState<OpenForm | undefined>();
  const [deleting, setDeleting] = useState<CalendarEvent | undefined>();
  const log = useChangeLog(LOG_LIMIT);
  const reloadLog = log.reload;

  /** Event id -> name from its newest log entry (entries come newest first). */
  const lastEditors = useMemo(() => {
    const names = new Map<number, string>();
    for (const entry of log.entries) {
      if (!names.has(entry.eventId)) names.set(entry.eventId, entry.editor);
    }
    return names;
  }, [log.entries]);

  function closeForm() {
    setOpenForm(undefined);
  }

  function onSaved() {
    closeForm();
    pageRef.current?.reload();
    reloadLog();
  }

  function onGone() {
    pageRef.current?.reload();
    reloadLog();
  }

  function finishDelete() {
    setDeleting(undefined);
    onSaved();
  }

  return (
    <>
      {boardOpen && <ChangesBoard onBack={() => navigate("calendar")} />}
      <div className="calendar-app" hidden={boardOpen}>
        <CalendarPage
          {...pageProps}
          initialDate={pageProps.initialDate ?? initial.date}
          initialView={pageProps.initialView ?? initial.view}
          onViewChange={writeQuery}
          lastEditors={lastEditors}
          ref={pageRef}
          onAddEvent={(date) => setOpenForm({ mode: "new", date })}
          onSelectEvent={(event) => setOpenForm({ mode: "edit", event })}
        />
        <RecentChanges log={log} onOpenBoard={() => navigate("changes")} />
      </div>
      {openForm?.mode === "new" && (
        <EventForm mode="new" initialDate={openForm.date} onClose={closeForm} onSaved={onSaved} onGone={onGone} />
      )}
      {openForm?.mode === "edit" && (
        <EventForm key={openForm.event.id} mode="edit" event={openForm.event} lastEditor={lastEditors.get(openForm.event.id)} onClose={closeForm} onSaved={onSaved} onGone={onGone} onDelete={setDeleting} />
      )}
      {deleting && (
        <DeleteDialog
          event={deleting}
          onCancel={() => setDeleting(undefined)}
          onDeleted={finishDelete}
          onStale={finishDelete}
        />
      )}
      {isPhone && <TabBar current={route} onNavigate={navigate} />}
    </>
  );
}
