import type { CalendarEvent } from "@calendar/shared";
import { useMemo, useRef, useState } from "react";
import { TabBar } from "../components";
import { ConnectionProvider } from "../hooks/useConnection";
import { useChangeLog } from "../hooks/useChangeLog";
import { useViewport } from "../hooks/useViewport";
import { useRoute } from "../routing/useRoute";
import { readQuery, writeQuery } from "../routing/queryState";
import { CalendarPage, type CalendarPageHandle, type CalendarPageProps } from "../views/CalendarPage";
import { CHANGE_LIMIT } from "./ChangeList";
import { ChangesTab } from "./ChangesTab";
import { DeleteDialog } from "./DeleteDialog";
import { EditorPicker } from "./EditorPicker";
import { EventForm } from "./EventForm";
import { RecentChanges } from "./RecentChanges";

/** What a caller may set on the page; the app supplies the rest. */
export type CalendarAppProps = Pick<CalendarPageProps, "initialDate" | "initialView">;

type OpenForm = { mode: "new"; date: Date } | { mode: "edit"; event: CalendarEvent };

/** The calendar with its event form: add and select open the form, a save closes it and reloads the view. */
export function CalendarApp(pageProps: CalendarAppProps) {
  return (
    <ConnectionProvider>
      <CalendarAppBody {...pageProps} />
    </ConnectionProvider>
  );
}

function CalendarAppBody(pageProps: CalendarAppProps) {
  const { route, navigate } = useRoute();
  const isPhone = useViewport() === "phone";
  // Wider screens keep the list beside the calendar, so only a phone shows it in the calendar's place.
  const isChangesTab = isPhone && route === "changes";
  // The query string supplies the date and view on first render and on reload; props win when given.
  const [initial] = useState(() => readQuery());
  const pageRef = useRef<CalendarPageHandle>(null);
  const [openForm, setOpenForm] = useState<OpenForm | undefined>();
  const [deleting, setDeleting] = useState<CalendarEvent | undefined>();
  // One fetch serves the list and the last editor of each event.
  const log = useChangeLog(CHANGE_LIMIT);
  const reloadLog = log.reload;
  const isLogUnreachable = log.status === "error" && Boolean(log.error?.isNetworkFailure);
  // The list's own Retry reads the events again too, so both recover together.
  const retryableLog = {
    ...log,
    reload: () => {
      pageRef.current?.reload();
      reloadLog();
    },
  };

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
      <CalendarPage
        initialDate={pageProps.initialDate ?? initial.date}
        initialView={pageProps.initialView ?? initial.view}
        onViewChange={writeQuery}
        lastEditors={lastEditors}
        ref={pageRef}
        onAddEvent={(date) => setOpenForm({ mode: "new", date })}
        onSelectEvent={(event) => setOpenForm({ mode: "edit", event })}
        editingAs={<EditorPicker />}
        aside={<RecentChanges log={retryableLog} />}
        changes={isChangesTab ? <ChangesTab log={retryableLog} /> : undefined}
        isLogUnreachable={isLogUnreachable}
        onReadRecovered={reloadLog}
      />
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
