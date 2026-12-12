import type { View } from "../components";

const VIEWS: readonly View[] = ["month", "week", "day"];

/** Reads `?date=YYYY-MM-DD&view=month|week|day`; a missing or invalid value gives undefined. */
export function readQuery(search: string = window.location.search): { date?: Date; view?: View } {
  const params = new URLSearchParams(search);
  const view = VIEWS.find((v) => v === params.get("view"));
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.get("date") ?? "");
  let date: Date | undefined;
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])) date = d;
  }
  return { date, view };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Writes date and view into the query string without adding a history entry. */
export function writeQuery(date: Date, view: View): void {
  const params = new URLSearchParams(window.location.search);
  params.set("date", `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`);
  params.set("view", view);
  window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params}${window.location.hash}`);
}
