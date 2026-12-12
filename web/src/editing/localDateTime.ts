function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

/** ISO instant to the local `YYYY-MM-DD` value a date input uses. */
export function isoToDateInput(iso: string): string {
  const date = new Date(iso);
  return dateToInput(date);
}

/** A date's local day as a date input value. */
export function dateToInput(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** ISO instant to the local `HH:mm` value a time input uses. */
export function isoToTimeInput(iso: string): string {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The local instant of a date input value and a time input value, or undefined when either is empty or not one. */
export function inputsToDate(day: string, time = "00:00"): Date | undefined {
  const dayParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const timeParts = /^(\d{2}):(\d{2})/.exec(time);
  if (!dayParts || !timeParts) return undefined;
  const date = new Date(2000, 0, 1, Number(timeParts[1]), Number(timeParts[2]));
  // Set apart from the constructor, which reads a year below 100 as 19xx.
  date.setFullYear(Number(dayParts[1]), Number(dayParts[2]) - 1, Number(dayParts[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}
