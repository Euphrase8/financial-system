import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { formatTime, type Time } from '@/components/ui/TimeColumns';
import { cn } from '@/lib/cn';
import { addDays, addMonths, formatDay, monthWeeks, today as todayIn, weekStart, type Day } from '@/lib/dates';

export interface CalendarEvent {
  id: string;
  title: string;
  day: Day;
  /** Without a start it lasts all day. */
  start?: Time;
  end?: Time;
  /** One color per kind of event, in a fixed order. Never the only sign of meaning. */
  kind?: 1 | 2 | 3 | 4;
}

type View = 'month' | 'week' | 'list';
const views: { id: View; label: string }[] = [
  { id: 'month', label: 'Month' },
  { id: 'week', label: 'Week' },
  { id: 'list', label: 'List' },
];

const bars = { 1: 'bg-chart-1', 2: 'bg-chart-2', 3: 'bg-chart-3', 4: 'bg-chart-4' } as const;
const tints = { 1: 'bg-chart-1/10', 2: 'bg-chart-2/10', 3: 'bg-chart-3/10', 4: 'bg-chart-4/10' } as const;

interface EventCalendarProps {
  events: CalendarEvent[];
  onOpen: (event: CalendarEvent) => void;
  /** Adds an event on the pressed day. */
  onAdd?: (day: Day) => void;
  /** Reports the visible days, so the caller can load them. */
  onRangeChange?: (from: Day, to: Day) => void;
  actions?: ReactNode;
  timeZone?: string;
  locale?: string;
  firstWeekday?: number;
  hour12?: boolean;
}

const byTime = (a: CalendarEvent, b: CalendarEvent) =>
  a.day.localeCompare(b.day) || (a.start ?? '').localeCompare(b.start ?? '');

/** Month for planning, week for hours, list for reading. Phones get a compact month with the day below. */
export function EventCalendar({
  events,
  onOpen,
  onAdd,
  onRangeChange,
  actions,
  timeZone,
  locale = 'en-GB',
  firstWeekday = 1,
  hour12 = false,
}: EventCalendarProps) {
  const today = todayIn(timeZone);
  const [cursor, setCursor] = useState(today);
  const [view, setView] = useState<View>('month');
  const [direction, setDirection] = useState<'next' | 'previous'>();
  const sorted = [...events].sort(byTime);
  const on = (day: Day) => sorted.filter((event) => event.day === day);

  const range = (day: Day, shown: View): [Day, Day] => {
    if (shown === 'week') return [weekStart(day, firstWeekday), addDays(weekStart(day, firstWeekday), 6)];
    const weeks = monthWeeks(day, firstWeekday);
    return [weeks[0]?.[0] ?? day, weeks.at(-1)?.at(-1) ?? day];
  };
  const go = (day: Day, shown = view) => {
    setDirection(day === cursor ? undefined : day > cursor ? 'next' : 'previous');
    setCursor(day);
    setView(shown);
    onRangeChange?.(...range(day, shown));
  };
  const turn = (step: number) => go(view === 'week' ? addDays(cursor, step * 7) : addMonths(cursor, step));

  const [from, to] = range(cursor, 'week');
  const title =
    view === 'week'
      ? `${formatDay(from, locale, { day: 'numeric', month: 'short' })} to ${formatDay(to, locale, { dateStyle: 'medium' })}`
      : formatDay(cursor, locale, { month: 'long', year: 'numeric' });
  const time = (event: CalendarEvent) => (event.start ? formatTime(event.start, hour12) : 'All day');

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-1">
          <Button size="sm" className="mr-2" onClick={() => go(today)}>
            Today
          </Button>
          <IconButton icon={ChevronLeft} label="Earlier" motion="back" onClick={() => turn(-1)} />
          <IconButton icon={ChevronRight} label="Later" motion="forward" onClick={() => turn(1)} />
          <h2 aria-live="polite" className="ml-2 text-base font-semibold">
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-5">
          <div role="group" aria-label="View" className="flex gap-5">
            {views.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => go(cursor, id)}
                className="relative h-9 text-[13px] text-muted transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:bg-accent after:transition-transform after:duration-250 after:ease-out-expo hover:text-ink aria-pressed:font-medium aria-pressed:text-ink aria-pressed:after:scale-x-100"
              >
                {label}
              </button>
            ))}
          </div>
          {actions}
        </div>
      </div>

      <div
        key={`${view}-${view === 'week' ? from : cursor.slice(0, 7)}`}
        className={cn(direction === 'next' ? 'animate-next' : direction === 'previous' ? 'animate-previous' : 'animate-fade-in')}
      >
        {view === 'month' && (
          <>
            <div aria-hidden className="grid grid-cols-7 border-b border-line">
              {monthWeeks(cursor, firstWeekday)[0]?.map((day) => (
                <span key={day} className="py-2 text-center text-xs text-muted sm:px-2 sm:text-left">
                  {formatDay(day, locale, { weekday: 'short' })}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthWeeks(cursor, firstWeekday)
                .flat()
                .map((day) => (
                  <MonthDay
                    key={day}
                    day={day}
                    name={formatDay(day, locale, { dateStyle: 'full' })}
                    events={on(day)}
                    outside={day.slice(0, 7) !== cursor.slice(0, 7)}
                    isToday={day === today}
                    isOpen={day === cursor}
                    time={time}
                    onOpen={onOpen}
                    onPick={() => setCursor(day)}
                    onAdd={onAdd && (() => onAdd(day))}
                    onMore={() => go(day, 'week')}
                  />
                ))}
            </div>
            <div className="sm:hidden">
              <DayList day={cursor} events={on(cursor)} {...{ locale, today, time, onOpen }} />
            </div>
          </>
        )}
        {view === 'week' && (
          <Week
            days={Array.from({ length: 7 }, (_, index) => addDays(from, index))}
            {...{ on, today, locale, hour12, time, onOpen }}
          />
        )}
        {view === 'list' && (
          <div className="mx-auto max-w-3xl pb-10">
            {[...new Set(sorted.map(({ day }) => day))]
              .filter((day) => day.slice(0, 7) === cursor.slice(0, 7))
              .map((day) => (
                <DayList key={day} day={day} events={on(day)} {...{ locale, today, time, onOpen }} />
              ))}
            {!sorted.some(({ day }) => day.slice(0, 7) === cursor.slice(0, 7)) && (
              <p className="py-16 text-center text-muted">Nothing planned this month</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface MonthDayProps {
  day: Day;
  name: string;
  events: CalendarEvent[];
  outside: boolean;
  isToday: boolean;
  isOpen: boolean;
  time: (event: CalendarEvent) => string;
  onOpen: (event: CalendarEvent) => void;
  onPick: () => void;
  onAdd?: () => void;
  onMore: () => void;
}

const FIT = 3;

function MonthDay({ day, name, events, outside, isToday, isOpen, time, onOpen, onPick, onAdd, onMore }: MonthDayProps) {
  const shown = events.length > FIT ? events.slice(0, FIT - 1) : events;
  const number = (
    <span
      className={cn(
        'grid size-7 place-items-center rounded-full text-[13px] tabular-nums',
        isToday && 'bg-accent font-semibold text-accent-ink',
      )}
    >
      {Number(day.slice(8))}
    </span>
  );
  const label = `${name}, ${events.length} ${events.length === 1 ? 'event' : 'events'}`;
  return (
    <div className={cn('relative min-w-0 border-b border-line sm:min-h-28 sm:border-r sm:p-1 sm:nth-[7n]:border-r-0', outside && 'text-muted/60')}>
      {/* Phone: the whole day is one button with marks. */}
      <button
        type="button"
        aria-label={label}
        aria-pressed={isOpen}
        onClick={onPick}
        className="flex h-14 w-full flex-col items-center gap-1 pt-1.5 aria-pressed:bg-sunken sm:hidden"
      >
        {number}
        <span className="flex gap-1">
          {events.slice(0, 3).map((event) => (
            <span key={event.id} className={cn('size-1.5 rounded-full', bars[event.kind ?? 1])} />
          ))}
        </span>
      </button>
      <div className="max-sm:hidden">
        {onAdd ? (
          <button type="button" aria-label={`Add on ${name}`} title="Add" onClick={onAdd} className="rounded-full before:absolute before:inset-0 hover:[&>span]:bg-sunken hover:[&>span]:text-ink">
            {number}
          </button>
        ) : (
          number
        )}
        <ul className="relative mt-0.5 grid grid-cols-1 gap-0.5">
          {shown.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => onOpen(event)}
                className={cn(
                  'flex h-6 w-full items-center gap-1.5 overflow-hidden rounded-sm pr-1.5 text-left text-xs text-ink transition-[filter] hover:brightness-95 dark:hover:brightness-125',
                  tints[event.kind ?? 1],
                )}
              >
                <span aria-hidden className={cn('h-full w-0.5 shrink-0', bars[event.kind ?? 1])} />
                {event.start && <span className="shrink-0 text-muted tabular-nums max-lg:hidden">{time(event)}</span>}
                <span className="truncate">{event.title}</span>
              </button>
            </li>
          ))}
          {events.length > shown.length && (
            <li>
              <button type="button" onClick={onMore} className="h-6 w-full rounded-sm px-2 text-left text-xs font-medium text-muted hover:text-ink">
                {events.length - shown.length} more
              </button>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

interface ListProps {
  day: Day;
  events: CalendarEvent[];
  locale: string;
  today: Day;
  time: (event: CalendarEvent) => string;
  onOpen: (event: CalendarEvent) => void;
}

function DayList({ day, events, locale, today, time, onOpen }: ListProps) {
  return (
    <section className="px-4 pt-6 sm:px-6">
      <h3 className={cn('border-b border-line pb-2 font-semibold', day === today && 'text-accent')}>
        {formatDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
      </h3>
      {events.length === 0 && <p className="py-5 text-muted">Nothing planned</p>}
      <ul>
        {events.map((event) => (
          <li key={event.id}>
            <button
              type="button"
              onClick={() => onOpen(event)}
              className="flex min-h-12 w-full items-center gap-3 border-b border-line text-left transition-colors hover:bg-sunken"
            >
              <span className="w-28 shrink-0 text-[13px] text-muted tabular-nums">
                {time(event)}
                {event.end && ` to ${event.end}`}
              </span>
              <span aria-hidden className={cn('h-5 w-0.5 rounded-full', bars[event.kind ?? 1])} />
              <span className="min-w-0 truncate font-medium">{event.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const minutes = (time: Time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const HOUR = 48;

/** Events that overlap share the width of the day. */
export function lanes(events: CalendarEvent[]): { event: CalendarEvent; lane: number; of: number }[] {
  const placed: { event: CalendarEvent; lane: number; group: number; from: number; to: number }[] = [];
  let group = 0;
  let groupEnd = -1;
  for (const event of [...events].sort(byTime)) {
    if (!event.start) continue;
    const from = minutes(event.start);
    const to = Math.max(from + 30, event.end ? minutes(event.end) : from + 60);
    if (from >= groupEnd) group++;
    groupEnd = Math.max(from >= groupEnd ? to : groupEnd, to);
    const busy = new Set(placed.filter((one) => one.group === group && one.to > from).map((one) => one.lane));
    let lane = 0;
    while (busy.has(lane)) lane++;
    placed.push({ event, lane, group, from, to });
  }
  return placed.map(({ event, lane, group: own }) => ({
    event,
    lane,
    of: Math.max(...placed.filter((one) => one.group === own).map((one) => one.lane)) + 1,
  }));
}

interface WeekProps extends Omit<ListProps, 'day' | 'events'> {
  days: Day[];
  on: (day: Day) => CalendarEvent[];
  hour12: boolean;
}

function Week({ days, on, today, locale, hour12, time, onOpen }: WeekProps) {
  const all = days.flatMap(on);
  const first = Math.min(8, ...all.map(({ start }) => (start ? Number(start.slice(0, 2)) : 8)));
  const last = Math.max(18, ...all.map(({ start, end }) => Math.ceil(minutes(end ?? start ?? '00:00') / 60)));
  const hours = Array.from({ length: last - first }, (_, index) => first + index);
  const whole = all.some(({ start }) => !start);
  const columns = 'grid grid-cols-[56px_repeat(7,minmax(96px,1fr))]';

  return (
    <div className="overflow-x-auto">
      <div className="min-w-max sm:min-w-0">
        <div className={cn(columns, 'border-b border-line')}>
          <span />
          {days.map((day) => (
            <div key={day} className="border-l border-line px-2 py-2 text-[13px]">
              <span className="text-muted">{formatDay(day, locale, { weekday: 'short' })} </span>
              <span className={cn('font-semibold tabular-nums', day === today && 'text-accent')}>{Number(day.slice(8))}</span>
            </div>
          ))}
        </div>
        {whole && (
          <div className={cn(columns, 'border-b border-line')}>
            <span className="py-1.5 pr-2 text-right text-xs text-muted">All day</span>
            {days.map((day) => (
              <div key={day} className="grid grid-cols-1 content-start gap-0.5 border-l border-line p-1">
                {on(day)
                  .filter(({ start }) => !start)
                  .map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onOpen(event)}
                      className={cn('flex h-6 items-center gap-1.5 overflow-hidden rounded-sm pr-1.5 text-left text-xs', tints[event.kind ?? 1])}
                    >
                      <span aria-hidden className={cn('h-full w-0.5 shrink-0', bars[event.kind ?? 1])} />
                      <span className="truncate">{event.title}</span>
                    </button>
                  ))}
              </div>
            ))}
          </div>
        )}
        <div className={columns}>
          <div aria-hidden>
            {hours.map((hour, index) => (
              <div key={hour} style={{ height: HOUR }} className="relative">
                {index > 0 && (
                  <span className="absolute -top-2 right-2 text-xs text-muted tabular-nums">
                    {formatTime(`${String(hour).padStart(2, '0')}:00`, hour12)}
                  </span>
                )}
              </div>
            ))}
          </div>
          {days.map((day) => (
            <div
              key={day}
              style={{ height: hours.length * HOUR, backgroundSize: `100% ${HOUR}px` }}
              className={cn(
                'relative border-l border-line bg-[linear-gradient(to_bottom,var(--line)_1px,transparent_1px)]',
                day === today && 'bg-accent/4',
              )}
            >
              {lanes(on(day)).map(({ event, lane, of }) => {
                const start = minutes(event.start ?? '00:00');
                const length = Math.max(30, (event.end ? minutes(event.end) : start + 60) - start);
                return (
                  <button
                    key={event.id}
                    type="button"
                    aria-label={`${event.title}, ${time(event)}`}
                    onClick={() => onOpen(event)}
                    style={{
                      top: ((start - first * 60) / 60) * HOUR + 1,
                      height: (length / 60) * HOUR - 2,
                      left: `calc(${(lane / of) * 100}% + 2px)`,
                      width: `calc(${100 / of}% - 4px)`,
                    }}
                    className="absolute overflow-hidden rounded-sm bg-surface text-left text-xs transition-[filter] hover:brightness-95 dark:hover:brightness-125"
                  >
                    <span className={cn('flex h-full gap-1.5 pr-1', tints[event.kind ?? 1])}>
                      <span aria-hidden className={cn('w-0.5 shrink-0', bars[event.kind ?? 1])} />
                      <span className="min-w-0 py-1 leading-4">
                        <span className="block truncate font-medium">{event.title}</span>
                        {length >= 45 && <span className="block truncate text-muted tabular-nums">{time(event)}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
