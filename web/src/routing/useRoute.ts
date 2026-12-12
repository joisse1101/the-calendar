import { useCallback, useSyncExternalStore } from "react";

export type Route = "calendar" | "changes";

const CHANGE_EVENT = "calendar:navigate";

function routeFor(pathname: string): Route | undefined {
  if (pathname === "/") return "calendar";
  if (pathname === "/changes") return "changes";
  return undefined;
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

/** The current route and a function that moves to another one, keeping the query string. */
export function useRoute(): { route: Route; navigate: (to: Route) => void } {
  const route = useSyncExternalStore(subscribe, currentRoute, () => "calendar" as Route);
  const navigate = useCallback((to: Route) => {
    const path = to === "changes" ? "/changes" : "/";
    window.history.pushState(null, "", `${path}${window.location.search}`);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return { route, navigate };
}
