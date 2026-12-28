import { CalendarClock, CalendarDays, CalendarRange, Clock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { addDays, addMonths, formatDay, monthEnd, monthStart, today as todayIn, type Day } from '@/lib/dates';
import { Button } from './Button';
import { Calendar, type CalendarProps } from './Calendar';
import { Picker, type PickerControl } from './Picker';
import { formatTime, TimeColumns, type Time } from './TimeColumns';

interface DateSettings extends PickerControl, Pick<CalendarProps, 'min' | 'max' | 'isUnavailable' | 'locale' | 'firstWeekday'> {
  placeholder?: string;
  clearable?: boolean;
  /** The business time zone, so that "today" is right for everyone. */
  timeZone?: string;
}

function split({ min, max, isUnavailable, locale = 'en-GB', firstWeekday, timeZone, clearable, placeholder, ...control }: DateSettings) {
  return {
    control,
    clearable,
    placeholder,
    locale,
    calendar: { min, max, isUnavailable, locale, firstWeekday, today: todayIn(timeZone) },
  };
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-2 border-t border-line p-2">{children}</div>;
}

interface DatePickerProps extends DateSettings {
  value?: Day;
  onChange: (value: Day | undefined) => void;
}

export function DatePicker({ value, onChange, ...settings }: DatePickerProps) {
  const { control, clearable, placeholder = 'Choose a date', locale, calendar } = split(settings);
  const [open, setOpen] = useState(false);
  const { today, min, max, isUnavailable } = calendar;
  const choose = (day: Day) => {
    onChange(day);
    setOpen(false);
  };
  const noToday = (min && today < min) || (max && today > max) || isUnavailable?.(today);
  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={setOpen}
      popup="dialog"
      icon={CalendarDays}
      text={value && formatDay(value, locale)}
      placeholder={placeholder}
      onClear={clearable ? () => onChange(undefined) : undefined}
    >
      <Calendar {...calendar} selected={{ from: value }} onSelect={choose} />
      {!noToday && (
        <Footer>
          <Button size="sm" variant="ghost" onClick={() => choose(today)}>
            Today
          </Button>
        </Footer>
      )}
    </Picker>
  );
}

export interface DayRange {
  from: Day;
  to: Day;
}

interface DateRangePickerProps extends DateSettings {
  value?: DayRange;
  onChange: (value: DayRange | undefined) => void;
}

function presets(today: Day): [string, DayRange][] {
  const lastMonth = addMonths(monthStart(today), -1);
  return [
    ['Today', { from: today, to: today }],
    ['Last 7 days', { from: addDays(today, -6), to: today }],
    ['Last 30 days', { from: addDays(today, -29), to: today }],
    ['This month', { from: monthStart(today), to: today }],
    ['Last month', { from: lastMonth, to: monthEnd(lastMonth) }],
    ['This year', { from: `${today.slice(0, 4)}-01-01`, to: today }],
  ];
}

/** Common periods first, then any two days. Both ends are included. */
export function DateRangePicker({ value, onChange, ...settings }: DateRangePickerProps) {
  const { control, clearable, placeholder = 'Choose dates', locale, calendar } = split(settings);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Day>();
  const named = presets(calendar.today);
  const match = named.find(([, range]) => range.from === value?.from && range.to === value?.to)?.[0];

  const toggle = (next: boolean) => {
    setAnchor(undefined);
    setOpen(next);
  };
  const choose = (range: DayRange) => {
    onChange(range);
    toggle(false);
  };
  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={toggle}
      popup="dialog"
      icon={CalendarRange}
      text={value && (match ?? `${formatDay(value.from, locale)} to ${formatDay(value.to, locale)}`)}
      placeholder={placeholder}
      onClear={clearable ? () => onChange(undefined) : undefined}
    >
      <div className="flex max-sm:flex-col">
        <div
          role="group"
          aria-label="Common periods"
          className="flex gap-1 border-line p-2 max-sm:scroll-x max-sm:border-b sm:w-36 sm:flex-col sm:border-r sm:py-3"
        >
          {named.map(([name, range]) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === match}
              onClick={() => choose(range)}
              className="h-9 shrink-0 rounded-md px-2.5 text-left text-[13px] whitespace-nowrap text-muted transition-colors hover:bg-sunken hover:text-ink aria-pressed:bg-sunken aria-pressed:font-medium aria-pressed:text-ink sm:h-8"
            >
              {name}
            </button>
          ))}
        </div>
        <div>
          <Calendar
            {...calendar}
            selected={value ?? {}}
            anchor={anchor}
            onSelect={(day) => {
              if (!anchor) return setAnchor(day);
              choose(day < anchor ? { from: day, to: anchor } : { from: anchor, to: day });
            }}
          />
          <p role="status" className="border-t border-line px-4 py-2.5 text-xs text-muted">
            {anchor ? `From ${formatDay(anchor, locale)}. Choose the last day.` : 'Choose the first day.'}
          </p>
        </div>
      </div>
    </Picker>
  );
}

interface TimeSettings {
  /** Minutes between choices. */
  step?: number;
  hour12?: boolean;
  seconds?: boolean;
}

interface TimePickerProps extends PickerControl, TimeSettings {
  value?: Time;
  onChange: (value: Time | undefined) => void;
  placeholder?: string;
  clearable?: boolean;
}

export function TimePicker({ value, onChange, step, hour12, seconds, placeholder = 'Choose a time', clearable, ...control }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={setOpen}
      popup="dialog"
      icon={Clock}
      text={value && formatTime(value, hour12)}
      placeholder={placeholder}
      onClear={clearable ? () => onChange(undefined) : undefined}
    >
      <TimeColumns value={value} onChange={onChange} step={step} hour12={hour12} seconds={seconds} focusFirst className="h-56" />
      <Footer>
        <span />
        <Button size="sm" variant="primary" onClick={() => setOpen(false)}>
          Done
        </Button>
      </Footer>
    </Picker>
  );
}

interface DateTimePickerProps extends DateSettings, TimeSettings {
  /** 'YYYY-MM-DDTHH:MM' in the business time zone. The server turns it into an instant. */
  value?: string;
  onChange: (value: string | undefined) => void;
}

export function DateTimePicker({ value, onChange, step, hour12, seconds, ...settings }: DateTimePickerProps) {
  const { control, clearable, placeholder = 'Choose date and time', locale, calendar } = split(settings);
  const [open, setOpen] = useState(false);
  const [day, time = '09:00'] = value?.split('T') ?? [];
  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={setOpen}
      popup="dialog"
      icon={CalendarClock}
      text={day && `${formatDay(day, locale)}, ${formatTime(time, hour12)}`}
      placeholder={placeholder}
      onClear={clearable ? () => onChange(undefined) : undefined}
    >
      <div className="flex max-sm:flex-col">
        <Calendar {...calendar} selected={{ from: day }} onSelect={(next) => onChange(`${next}T${time}`)} />
        <TimeColumns
          value={day ? time : undefined}
          onChange={(next) => onChange(`${day ?? calendar.today}T${next}`)}
          step={step}
          hour12={hour12}
          seconds={seconds}
          className={cn('border-line max-sm:h-40 max-sm:border-t sm:h-[336px] sm:border-l')}
        />
      </div>
      <Footer>
        <span className="pl-2 text-[13px] text-muted">{day && `${formatDay(day, locale)}, ${formatTime(time, hour12)}`}</span>
        <Button size="sm" variant="primary" onClick={() => setOpen(false)}>
          Done
        </Button>
      </Footer>
    </Picker>
  );
}
