import { addDays, formatDay, today, type Day } from '@/lib/dates';

/** The calendar day of a moment, where the person lives. */
export function dayOf(iso: string, timeZone: string): Day {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short' }).format(new Date(iso));
}

/** The moment of a wall-clock time in a time zone. */
function momentAt(day: Day, time: string, timeZone: string): Date {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  const shown = new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'medium' }).format(wanted);
  return new Date(wanted - (Date.parse(`${shown.replace(' ', 'T')}Z`) - wanted));
}

/** Today means now. An earlier day means noon, because the hour is no longer known. */
export function momentFor(day: Day, timeZone: string): string {
  return (day === today(timeZone) ? new Date() : momentAt(day, '12:00', timeZone)).toISOString();
}

export function dayTitle(day: Day, timeZone: string): string {
  const now = today(timeZone);
  if (day === now) return 'Today';
  if (day === addDays(now, -1)) return 'Yesterday';
  const sameYear = day.slice(0, 4) === now.slice(0, 4);
  return formatDay(day, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: sameYear ? undefined : 'numeric' });
}

export function momentText(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(iso));
}
