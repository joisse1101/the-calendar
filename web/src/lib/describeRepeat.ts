import type { RepeatRule } from "@calendar/shared";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NTH = ["first", "second", "third", "fourth", "last"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The date's parts from `yyyy-mm-dd`, read without a time zone. */
function parts(date: string): { year: number; month: number; day: number; weekday: number } {
  const [year, month, day] = date.split("-").map(Number);
  // 0 = Monday, as the rule's days are.
  const weekday = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return { year, month: month - 1, day, weekday };
}

/** Which of its weekday in the month the date is, 5 for the last one. */
function nthOfMonth(date: string): number {
  const { year, month, day } = parts(date);
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return day + 7 > lastDay ? 5 : Math.ceil(day / 7);
}

/**
 * A rule in words: "Every week on Sat, 6 times". `date` is the occurrence's date (`yyyy-mm-dd`):
 * its weekday and day name the day of a monthly or yearly rule, and a monthly weekday rule's own
 * `nth` wins over the date's when it has one.
 */
export function describeRepeat(rule: RepeatRule, date: string): string {
  const day = parts(date);
  let text = rule.every === 1 ? `Every ${rule.freq}` : `Every ${rule.every} ${rule.freq}s`;
  if (rule.freq === "week") {
    const days = [...rule.days].sort((a, b) => a - b).map((n) => DAYS[n].slice(0, 3));
    text += ` on ${days.join(", ")}`;
  }
  if (rule.freq === "month") {
    text +=
      rule.monthBy === "weekday"
        ? ` on the ${NTH[(rule.nth ?? nthOfMonth(date)) - 1]} ${DAYS[day.weekday]}`
        : ` on day ${day.day}`;
  }
  if (rule.freq === "year") text += ` on ${day.day} ${MONTHS[day.month]}`;
  if (rule.ends === "date" && rule.until) {
    const until = parts(rule.until);
    text += `, until ${until.day} ${MONTHS[until.month]} ${until.year}`;
  }
  if (rule.ends === "count") text += `, ${rule.count} ${rule.count === 1 ? "time" : "times"}`;
  return text;
}
