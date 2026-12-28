import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { addDays, addMonths, formatDay, monthStart, monthWeeks, weekStart, type Day } from '@/lib/dates';
import { IconButton } from './IconButton';

export interface CalendarProps {
  /** One day, or both ends of a range. */
  selected: { from?: Day; to?: Day };
  onSelect: (day: Day) => void;
  today: Day;
  /** The first end of a range, waiting for the second. The pointer previews the rest. */
  anchor?: Day;
  min?: Day;
  max?: Day;
  isUnavailable?: (day: Day) => boolean;
  locale?: string;
  /** 0 is Sunday, 1 is Monday. */
  firstWeekday?: number;
}

type View = 'days' | 'months' | 'years';

/** Month grid with quick jumps: press the title for months, again for years. */
export function Calendar({
  selected,
  onSelect,
  today,
  anchor,
  min,
  max,
  isUnavailable,
  locale = 'en-GB',
  firstWeekday = 1,
}: CalendarProps) {
  const [cursor, setCursor] = useState(selected.to ?? selected.from ?? today);
  const [view, setView] = useState<View>('days');
  const [moved, setMoved] = useState<'next' | 'previous'>();
  const [hover, setHover] = useState<Day>();
  const root = useRef<HTMLDivElement>(null);
  const followFocus = useRef(false);

  useEffect(() => {
    if (!followFocus.current) return;
    followFocus.current = false;
    root.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [cursor, view]);

  const blocked = (day: Day) => (min && day < min) || (max && day > max) || isUnavailable?.(day) || false;
  const year = Number(cursor.slice(0, 4));
  const page = year - (year % 12);

  const go = (to: Day, focus = false) => {
    if (to.slice(0, 7) !== cursor.slice(0, 7)) setMoved(to > cursor ? 'next' : 'previous');
    followFocus.current = focus;
    setCursor(to);
  };
  const turn = (step: number) => go(addMonths(cursor, step * { days: 1, months: 12, years: 144 }[view]));
  const show = (next: View) => {
    followFocus.current = true;
    setMoved(undefined);
    setView(next);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const to = {
      ArrowLeft: addDays(cursor, -1),
      ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7),
      ArrowDown: addDays(cursor, 7),
      Home: weekStart(cursor, firstWeekday),
      End: addDays(weekStart(cursor, firstWeekday), 6),
      PageUp: addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: addMonths(cursor, event.shiftKey ? 12 : 1),
    }[event.key];
    if (!to) return;
    event.preventDefault();
    go(to, true);
  };

  const ends = anchor ? [anchor, hover ?? cursor] : [selected.from, selected.to ?? selected.from];
  const [from, to] = [...ends].sort();
  const weeks = monthWeeks(cursor, firstWeekday);
  const title =
    view === 'days'
      ? formatDay(cursor, locale, { month: 'long', year: 'numeric' })
      : view === 'months'
        ? String(year)
        : `${page} to ${page + 11}`;
  const unit = { days: 'month', months: 'year', years: 'years' }[view];
  const tile =
    'h-11 rounded-lg text-sm transition-colors hover:bg-sunken aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-accent-ink';

  return (
    <div ref={root} className="w-full p-3 sm:w-[276px]">
      <div className="mb-2 flex items-center justify-between">
        <IconButton icon={ChevronLeft} label={`Previous ${unit}`} motion="back" onClick={() => turn(-1)} />
        <button
          type="button"
          aria-live="polite"
          disabled={view === 'years'}
          onClick={() => show(view === 'days' ? 'months' : 'years')}
          className="h-8 rounded-md px-3 text-sm font-semibold transition-colors hover:bg-sunken disabled:pointer-events-none"
        >
          {title}
        </button>
        <IconButton icon={ChevronRight} label={`Next ${unit}`} motion="forward" onClick={() => turn(1)} />
      </div>

      <div
        key={view === 'days' ? monthStart(cursor) : `${view}-${view === 'months' ? year : page}`}
        className={cn(moved === 'next' ? 'animate-next' : moved === 'previous' ? 'animate-previous' : 'animate-fade-in')}
      >
        {view === 'days' ? (
          <div role="grid" tabIndex={-1} aria-label={title} onKeyDown={onKeyDown} onPointerLeave={() => setHover(undefined)}>
            <div role="row" className="grid grid-cols-7">
              {weeks[0]?.map((day) => (
                <span
                  key={day}
                  role="columnheader"
                  aria-label={formatDay(day, locale, { weekday: 'long' })}
                  className="grid h-8 place-items-center text-xs text-muted"
                >
                  {formatDay(day, locale, { weekday: 'short' }).slice(0, 2)}
                </span>
              ))}
            </div>
            {weeks.map((week) => (
              <div key={week[0]} role="row" className="grid grid-cols-7">
                {week.map((day, index) => {
                  const isEnd = day === from || day === to;
                  const inside = from !== undefined && to !== undefined && from !== to && day >= from && day <= to;
                  const off = blocked(day);
                  return (
                    <div
                      key={day}
                      role="gridcell"
                      aria-selected={isEnd || inside}
                      className={cn(
                        'my-px',
                        inside && 'bg-accent/10',
                        inside && (day === from || index === 0) && 'rounded-l-lg',
                        inside && (day === to || index === 6) && 'rounded-r-lg',
                      )}
                    >
                      <button
                        type="button"
                        tabIndex={day === cursor ? 0 : -1}
                        data-autofocus={day === cursor || undefined}
                        aria-label={formatDay(day, locale, { dateStyle: 'full' })}
                        aria-current={day === today ? 'date' : undefined}
                        aria-disabled={off || undefined}
                        onPointerEnter={() => setHover(day)}
                        onClick={() => {
                          if (off) return;
                          setCursor(day);
                          onSelect(day);
                        }}
                        className={cn(
                          'h-10 w-full rounded-lg text-sm tabular-nums transition-[background-color,color,scale] duration-150 active:scale-95 sm:h-9',
                          day.slice(0, 7) !== cursor.slice(0, 7) && 'text-muted/60',
                          day === today && 'font-semibold text-accent',
                          isEnd ? 'bg-accent font-medium text-accent-ink' : !off && 'hover:bg-sunken',
                          off && 'cursor-default text-muted/50 line-through active:scale-100',
                        )}
                      >
                        {Number(day.slice(8))}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="grid h-[254px] grid-cols-3 content-evenly gap-1 sm:h-[260px]">
            {Array.from({ length: 12 }, (_, index) => {
              const day = addMonths(cursor, view === 'months' ? index + 1 - Number(cursor.slice(5, 7)) : (page + index - year) * 12);
              return (
                <button
                  key={index}
                  type="button"
                  aria-pressed={day === cursor}
                  data-autofocus={day === cursor || undefined}
                  onClick={() => {
                    setCursor(day);
                    show(view === 'years' ? 'months' : 'days');
                  }}
                  className={tile}
                >
                  {view === 'months' ? formatDay(day, locale, { month: 'short' }) : day.slice(0, 4)}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
