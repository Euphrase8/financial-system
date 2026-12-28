import { SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DateRangePicker, type DayRange } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { MultiSelect, type Option } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { formatDay } from '@/lib/dates';

export type FilterField =
  | { id: string; label: string; kind: 'options'; options: Option[] }
  | { id: string; label: string; kind: 'period' }
  | { id: string; label: string; kind: 'amount'; currency?: string };

export interface AmountRange {
  min: string;
  max: string;
}

export type FilterValue = string[] | DayRange | AmountRange;
/** Holds only filters that are in use. Keep it in the address, so links and Back restore it. */
export type Filters = Record<string, FilterValue>;

const isAmount = (value?: FilterValue): value is AmountRange => !!value && 'min' in value;
const isPeriod = (value?: FilterValue): value is DayRange => !!value && 'from' in value;
const isEmpty = (value: FilterValue) =>
  Array.isArray(value) ? value.length === 0 : isAmount(value) && !value.min && !value.max;

function without(filters: Filters, id: string): Filters {
  const { [id]: _, ...rest } = filters;
  return rest;
}

interface FilterPanelProps {
  fields: FilterField[];
  value: Filters;
  onChange: (value: Filters) => void;
  timeZone?: string;
}

/** Opens beside the table. Nothing changes until the person applies it. */
export function FilterPanel({ fields, value, onChange, timeZone }: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const used = Object.keys(value).length;

  const set = (id: string, next?: FilterValue) =>
    setDraft((now) => (next === undefined || isEmpty(next) ? without(now, id) : { ...now, [id]: next }));
  const swapped = fields.find((field) => {
    const range = draft[field.id];
    return isAmount(range) && range.min && range.max && Number(range.min) > Number(range.max);
  });

  return (
    <>
      <Button
        icon={SlidersHorizontal}
        iconMotion="grow"
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
      >
        <span className="max-sm:sr-only">Filters</span>
        {used > 0 && <span className="font-semibold text-accent tabular-nums">{used}</span>}
      </Button>
      <SidePanel
        open={open}
        onOpenChange={setOpen}
        title="Filters"
        footer={
          <>
            <Button variant="ghost" disabled={Object.keys(draft).length === 0} onClick={() => setDraft({})}>
              Clear all
            </Button>
            <Button type="submit" form="table-filters" variant="primary">
              Show results
            </Button>
          </>
        }
      >
        <form
          id="table-filters"
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (swapped) return;
            onChange(draft);
            setOpen(false);
          }}
        >
          {fields.map((field) => {
            const current = draft[field.id];
            if (field.kind === 'amount') {
              const range = isAmount(current) ? current : { min: '', max: '' };
              return (
                <fieldset key={field.id}>
                  <legend className="mb-1.5 text-[13px] font-medium">
                    {field.label}
                    {field.currency && <span className="font-normal text-muted"> {field.currency}</span>}
                  </legend>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <MoneyInput
                      aria-label={`${field.label}, lowest`}
                      placeholder="Lowest"
                      value={range.min}
                      onChange={(min) => set(field.id, { ...range, min })}
                    />
                    <span className="text-muted">to</span>
                    <MoneyInput
                      aria-label={`${field.label}, highest`}
                      placeholder="Highest"
                      value={range.max}
                      onChange={(max) => set(field.id, { ...range, max })}
                    />
                  </div>
                  {swapped === field && (
                    <p role="alert" className="mt-1.5 text-xs text-danger">
                      The lowest amount is above the highest
                    </p>
                  )}
                </fieldset>
              );
            }
            return (
              <FormField key={field.id} label={field.label}>
                {(control) =>
                  field.kind === 'options' ? (
                    <MultiSelect
                      {...control}
                      placeholder="Any"
                      options={field.options}
                      value={Array.isArray(current) ? current : []}
                      onChange={(next) => set(field.id, next)}
                    />
                  ) : (
                    <DateRangePicker
                      {...control}
                      clearable
                      placeholder="Any time"
                      timeZone={timeZone}
                      value={isPeriod(current) ? current : undefined}
                      onChange={(next) => set(field.id, next)}
                    />
                  )
                }
              </FormField>
            );
          })}
        </form>
      </SidePanel>
    </>
  );
}

function describe(field: FilterField, value: FilterValue, locale: string): string {
  if (isPeriod(value)) {
    return value.from === value.to ? formatDay(value.from, locale) : `${formatDay(value.from, locale)} to ${formatDay(value.to, locale)}`;
  }
  if (isAmount(value)) {
    const show = (amount: string) => Number(amount).toLocaleString(locale);
    if (value.min && value.max) return `${show(value.min)} to ${show(value.max)}`;
    return value.min ? `from ${show(value.min)}` : `up to ${show(value.max)}`;
  }
  const names = value.map((one) => (field.kind === 'options' && field.options.find((option) => option.value === one)?.label) || one);
  return names.length > 2 ? `${names.length} chosen` : names.join(', ');
}

interface ActiveFiltersProps {
  fields: FilterField[];
  value: Filters;
  onChange: (value: Filters) => void;
  locale?: string;
}

/** What narrows the list right now, each with its own way out. */
export function ActiveFilters({ fields, value, onChange, locale = 'en-GB' }: ActiveFiltersProps) {
  const used = fields.filter(({ id }) => value[id]);
  if (used.length === 0) return null;
  return (
    <ul aria-label="Filters in use" className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line px-4 py-2 text-[13px] sm:px-6">
      {used.map((field) => (
        <li key={field.id} className="inline-flex animate-step items-center gap-1">
          <span className="text-muted">{field.label}</span>
          <span className="font-medium">{describe(field, value[field.id] ?? [], locale)}</span>
          <button
            type="button"
            aria-label={`Remove filter ${field.label}`}
            title="Remove"
            onClick={() => onChange(without(value, field.id))}
            className="group/control relative grid size-6 place-items-center text-muted transition-colors before:absolute before:-inset-2 hover:text-ink"
          >
            <X aria-hidden size={14} strokeWidth={1.75} className="transition-transform duration-200 group-hover/control:rotate-90" />
          </button>
        </li>
      ))}
      {used.length > 1 && (
        <li>
          <button type="button" onClick={() => onChange({})} className="h-8 font-medium text-accent hover:text-accent-hover">
            Clear all
          </button>
        </li>
      )}
    </ul>
  );
}
