import type { CalendarEvent } from "@calendar/shared";
import { useRef, useState } from "react";
import { CalendarPage, type CalendarPageHandle, type CalendarPageProps } from "../views/CalendarPage";
import { DeleteDialog } from "./DeleteDialog";
import { EventForm } from "./EventForm";

type OpenForm = { mode: "new"; date: Date } | { mode: "edit"; event: CalendarEvent };

/** The calendar with its event form: add and select open the form, a save closes it and reloads the view. */
export function CalendarApp(pageProps: Omit<CalendarPageProps, "onAddEvent" | "onSelectEvent" | "ref">) {
  const pageRef = useRef<CalendarPageHandle>(null);
  const [openForm, setOpenForm] = useState<OpenForm | undefined>();
  const [deleting, setDeleting] = useState<CalendarEvent | undefined>();

  function closeForm() {
    setOpenForm(undefined);
  }

  function onSaved() {
    closeForm();
    pageRef.current?.reload();
  }

  function finishDelete() {
    setDeleting(undefined);
    onSaved();
  }

  return (
    <>
      <CalendarPage
        {...pageProps}
        ref={pageRef}
        onAddEvent={(date) => setOpenForm({ mode: "new", date })}
        onSelectEvent={(event) => setOpenForm({ mode: "edit", event })}
      />
      {openForm?.mode === "new" && (
        <EventForm mode="new" initialDate={openForm.date} onClose={closeForm} onSaved={onSaved} />
      )}
      {openForm?.mode === "edit" && (
        <EventForm key={openForm.event.id} mode="edit" event={openForm.event} onClose={closeForm} onSaved={onSaved} onDelete={setDeleting} />
      )}
      {deleting && (
        <DeleteDialog
          event={deleting}
          onCancel={() => setDeleting(undefined)}
          onDeleted={finishDelete}
          onStale={finishDelete}
        />
      )}
    </>
  );
}
