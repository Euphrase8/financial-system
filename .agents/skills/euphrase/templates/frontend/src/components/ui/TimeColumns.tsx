import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

/** 'HH:MM', or 'HH:MM:SS' with seconds, on a 24-hour clock, whatever is shown. */
export type Time = string;

const two = (value: number) => String(value).padStart(2, '0');

export function formatTime(time: Time, hour12 = false): string {
  if (!hour12) return time;
  const hour = Number(time.slice(0, 2));
  return `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? 'AM' : 'PM'}`;
}

interface TimeColumnsProps {
  value?: Time;
  onChange: (value: Time) => void;
  step?: number;
  hour12?: boolean;
  /** For clock records, where the second matters. */
  seconds?: boolean;
  focusFirst?: boolean;
  className?: string;
}

/** Hours and minutes side by side, each scrolled to its current choice. */
export function TimeColumns({ value, onChange, step = 5, hour12 = false, seconds = false, focusFirst = false, className }: TimeColumnsProps) {
  const hour = value ? Number(value.slice(0, 2)) : undefined;
  const minute = value ? Number(value.slice(3, 5)) : undefined;
  const second = value ? Number(value.slice(6, 8)) : undefined;
  const set = (nextHour = hour ?? 9, nextMinute = minute ?? 0, nextSecond = second ?? 0) =>
    onChange(`${two(nextHour)}:${two(nextMinute)}${seconds ? `:${two(nextSecond)}` : ''}`);
  const afternoon = (hour ?? 9) >= 12;

  const minutes = Array.from({ length: Math.ceil(60 / step) }, (_, index) => index * step);
  // Keeps a time such as 10:07 that came from elsewhere.
  if (minute !== undefined && !minutes.includes(minute)) minutes.push(minute);

  return (
    <div className={cn('flex gap-1 p-2', className)}>
      <Column
        label="Hour"
        focusFirst={focusFirst}
        items={Array.from({ length: hour12 ? 12 : 24 }, (_, index) => ({
          value: hour12 && afternoon ? index + 12 : index,
          text: hour12 ? String(index || 12) : two(index),
        }))}
        value={hour}
        onChange={(next) => set(next)}
      />
      <Column
        label="Minute"
        items={minutes.sort((a, b) => a - b).map((one) => ({ value: one, text: two(one) }))}
        value={minute}
        onChange={(next) => set(undefined, next)}
      />
      {seconds && (
        <Column
          label="Second"
          items={Array.from({ length: 60 }, (_, index) => ({ value: index, text: two(index) }))}
          value={second}
          onChange={(next) => set(undefined, undefined, next)}
        />
      )}
      {hour12 && (
        <Column
          label="Half of day"
          items={[
            { value: 0, text: 'AM' },
            { value: 12, text: 'PM' },
          ]}
          value={hour === undefined ? undefined : afternoon ? 12 : 0}
          onChange={(next) => set(((hour ?? 9) % 12) + next)}
        />
      )}
    </div>
  );
}

interface ColumnProps {
  label: string;
  items: { value: number; text: string }[];
  value?: number;
  onChange: (value: number) => void;
  focusFirst?: boolean;
}

function Column({ label, items, value, onChange, focusFirst }: ColumnProps) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const at = items.findIndex((item) => item.value === value);

  useEffect(() => {
    const box = ref.current;
    const item = box?.children[at];
    if (!box || !(item instanceof HTMLElement)) return;
    // Only the column scrolls. `scrollIntoView` would also move the page.
    box.scrollTo?.({
      top: item.offsetTop - box.clientHeight / 2 + item.clientHeight / 2,
      behavior: opened.current ? 'smooth' : 'instant',
    });
    opened.current = true;
  }, [at]);

  const onKeyDown = (event: KeyboardEvent) => {
    const last = items.length - 1;
    const next = {
      ArrowDown: at >= last ? 0 : at + 1,
      ArrowUp: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    const item = next === undefined ? undefined : items[next];
    if (!item) return;
    event.preventDefault();
    onChange(item.value);
  };

  return (
    <div
      ref={ref}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
      data-autofocus={focusFirst || undefined}
      onKeyDown={onKeyDown}
      className="scroll-y relative min-w-14 flex-1 overscroll-contain rounded-lg"
    >
      {items.map((item, index) => (
        <div
          key={item.value}
          id={`${id}-${index}`}
          role="option"
          tabIndex={-1}
          aria-selected={index === at}
          onClick={() => onChange(item.value)}
          onKeyDown={onKeyDown}
          className={cn(
            'grid h-11 cursor-default place-items-center rounded-lg text-sm tabular-nums transition-colors select-none sm:h-9',
            index === at ? 'bg-accent font-medium text-accent-ink' : 'hover:bg-sunken',
          )}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
}
