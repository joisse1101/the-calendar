import type { CalendarEvent, SeriesScope } from "@calendar/shared";
import { useEffect, useRef, useState } from "react";
import { AdminPage } from "../admin/AdminPage";
import { TabBar } from "../components";
import { ConnectionProvider } from "../hooks/useConnection";
import { useChangeLog } from "../hooks/useChangeLog";
import { useViewport } from "../hooks/useViewport";
import { useRoute } from "../routing/useRoute";
import { readQuery, writeQuery } from "../routing/queryState";
import { eventKey } from "../lib/groupByDay";
import { useSession } from "../session/SessionContext";
import { ProfileControl } from "../settings/ProfileControl";
import { SettingsScreen } from "../settings/SettingsScreen";
import { CalendarPage, type CalendarPageHandle, type CalendarPageProps } from "../views/CalendarPage";
import { CHANGE_LIMIT } from "./ChangeList";
import { ChangesTab } from "./ChangesTab";
import { DeleteDialog } from "./DeleteDialog";
import { EventForm } from "./EventForm";
import { RecentChanges } from "./RecentChanges";

/** What a caller may set on the calendar page; the app supplies the rest. */
export type CalendarAppProps = Pick<CalendarPageProps, "initialDate" | "initialView">;

type OpenForm = { mode: "new"; date: Date } | { mode: "edit"; event: CalendarEvent };

/** The page for the current route: the admin page for an admin on `/admin`, else the calendar. */
export function CalendarApp(pageProps: CalendarAppProps) {
  const { route, navigate } = useRoute();
  const { isAdmin } = useSession();

  // A member has no admin page: the address becomes the calendar's.
  const isAdminRefused = route === "admin" && !isAdmin;
  useEffect(() => {
    if (isAdminRefused) navigate("calendar", { replace: true });
  }, [isAdminRefused, navigate]);

  if (route === "admin" && isAdmin) return <AdminPage onBack={() => navigate("calendar")} />;
  return (
    <ConnectionProvider>
      <CalendarAppBody {...pageProps} />
    </ConnectionProvider>
  );
}

function CalendarAppBody(pageProps: CalendarAppProps) {
  const { route, navigate } = useRoute();
  const { isAdmin, names } = useSession();
  const isPhone = useViewport() === "phone";
  // Wider screens keep the list beside the calendar, so only a phone shows it in the calendar's place.
  const isChangesTab = isPhone && route === "changes";
  // Likewise the Settings screen; wider screens reach Settings from the profile control instead.
  const isSettingsScreen = isPhone && route === "settings";
  // The query string supplies the date and view on first render and on reload; props win when given.
  const [initial] = useState(() => readQuery());
  const pageRef = useRef<CalendarPageHandle>(null);
  // The phone's camera screen covers the tab bar; its back arrow brings it back.
  const [isCameraScreen, setIsCameraScreen] = useState(false);
  const [openForm, setOpenForm] = useState<OpenForm | undefined>();
  const [deleting, setDeleting] = useState<{ event: CalendarEvent; scope: SeriesScope } | undefined>();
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

  function closeForm() {
    setOpenForm(undefined);
  }

  function onSaved() {
    closeForm();
    pageRef.current?.invalidate();
    reloadLog();
  }

  /** A write found that the views hold an event someone else has since changed or deleted. */
  function onOutdated() {
    pageRef.current?.invalidate();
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
        ref={pageRef}
        onAddEvent={(date) => setOpenForm({ mode: "new", date })}
        onSelectEvent={(event) => setOpenForm({ mode: "edit", event })}
        account={<ProfileControl onOpenAdmin={isAdmin ? () => navigate("admin") : undefined} />}
        aside={<RecentChanges log={retryableLog} isOfflineBannerAbove />}
        changes={isChangesTab ? <ChangesTab log={retryableLog} /> : undefined}
        settings={isSettingsScreen ? <SettingsScreen /> : undefined}
        isLogUnreachable={isLogUnreachable}
        onReadRecovered={reloadLog}
        onCameraScreenChange={setIsCameraScreen}
      />
      {openForm?.mode === "new" && (
        <EventForm mode="new" initialDate={openForm.date} onClose={closeForm} onSaved={onSaved} onOutdated={onOutdated} />
      )}
      {openForm?.mode === "edit" && (
        <EventForm
          key={eventKey(openForm.event)}
          mode="edit"
          event={openForm.event}
          lastEditor={names.find((entry) => entry.id === openForm.event.updatedBy)?.name}
          onClose={closeForm}
          onSaved={onSaved}
          onOutdated={onOutdated}
          onDelete={(event, scope) => setDeleting({ event, scope })}
        />
      )}
      {deleting && (
        <DeleteDialog
          event={deleting.event}
          scope={deleting.scope}
          onCancel={() => setDeleting(undefined)}
          onDeleted={finishDelete}
          onStale={finishDelete}
        />
      )}
      {isPhone && !isCameraScreen && <TabBar current={route} onNavigate={navigate} isAdmin={isAdmin} onOpenAdmin={() => navigate("admin")} />}
    </>
  );
}
