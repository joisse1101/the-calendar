function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** ISO instant to the local `YYYY-MM-DDTHH:mm` value a datetime-local input uses. */
export function isoToLocalInput(iso: string): string {
  const date = new Date(iso);
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Local datetime-local value to an ISO instant, or undefined when it is empty or not a date. */
export function localInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
