import { useCallback, useSyncExternalStore } from "react";

export type Route = "calendar" | "changes" | "settings" | "admin";

const CHANGE_EVENT = "calendar:navigate";

const PATHS: Record<Route, string> = { calendar: "/", changes: "/changes", settings: "/settings", admin: "/admin" };

function routeFor(pathname: string): Route | undefined {
  return (Object.keys(PATHS) as Route[]).find((route) => PATHS[route] === pathname);
}

/** Sends an unknown path to `/`, keeping the query string, and returns the route. */
function currentRoute(): Route {
  const route = routeFor(window.location.pathname);
  if (route) return route;
  window.history.replaceState(window.history.state, "", `/${window.location.search}${window.location.hash}`);
  return "calendar";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/**
 * The current route and a function that moves to another one, keeping the query string.
 * With `replace` the move takes the current history entry's place, so Back does not return to it.
 */
export function useRoute(): { route: Route; navigate: (to: Route, options?: { replace?: boolean }) => void } {
  const route = useSyncExternalStore(subscribe, currentRoute, () => "calendar" as Route);
  const navigate = useCallback((to: Route, options?: { replace?: boolean }) => {
    const url = `${PATHS[to]}${window.location.search}`;
    if (options?.replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return { route, navigate };
}
