import { useState } from "react";
import { currentFilter } from "../lib/eventPeople";
import { useSessionNames } from "../session/SessionContext";
import { safeLocalStorage } from "../theme/theme";

export const PEOPLE_FILTER_KEY = "calendar-people-filter";

/** The remembered ids, or none (Everyone) when storage is blocked or the record is unreadable. */
function readRemembered(): number[] {
  try {
    const stored: unknown = JSON.parse(safeLocalStorage()?.getItem(PEOPLE_FILTER_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is number => typeof id === "number") : [];
  } catch {
    return [];
  }
}

function remember(people: readonly number[]): void {
  try {
    safeLocalStorage()?.setItem(PEOPLE_FILTER_KEY, JSON.stringify(people));
  } catch {
    // The choice then lasts for this visit only.
  }
}

/** Whose events the calendar shows, remembered on the device. An empty list is Everyone. */
export function usePeopleFilter(): [filter: number[], setFilter: (people: number[]) => void] {
  const names = useSessionNames();
  const [chosen, setChosen] = useState<readonly number[]>(readRemembered);

  function setFilter(people: number[]) {
    setChosen(people);
    remember(people);
  }

  return [currentFilter(chosen, names), setFilter];
}
