/**
 * Calendar days are 'YYYY-MM-DD' text and times are 'HH:MM'. They carry no time
 * zone, so a due date never moves by a day between two users.
 */
export type Day = string;

const utc = (day: Day) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date): Day => date.toISOString().slice(0, 10);

/** Today where the business is, not where the browser is. */
export function today(timeZone?: string): Day {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short' }).format(new Date());
}

export function addDays(day: Day, amount: number): Day {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDay(date);
}

/** 31 January plus one month is the last day of February. */
export function addMonths(day: Day, amount: number): Day {
  const date = utc(day);
  const wanted = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + amount);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(wanted, last));
  return toDay(date);
}

export const monthStart = (day: Day): Day => `${day.slice(0, 7)}-01`;
export const monthEnd = (day: Day): Day => addDays(addMonths(monthStart(day), 1), -1);

export function weekStart(day: Day, firstWeekday = 1): Day {
  return addDays(day, -((utc(day).getUTCDay() - firstWeekday + 7) % 7));
}

/** Always six weeks, so the calendar keeps its height from month to month. */
export function monthWeeks(day: Day, firstWeekday = 1): Day[][] {
  const first = weekStart(monthStart(day), firstWeekday);
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (__, index) => addDays(first, week * 7 + index)));
}

export function formatDay(day: Day, locale: string, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(utc(day));
}
