import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { SwitchRow } from '@/components/ui/Switch';
import type { TransactionQuery } from './api';
import { toChips, typeOptions } from './activity-filters';
import { accountIcon } from './kinds';
import { useAccounts, useCategories } from './queries';

interface ActivityFiltersProps {
  value: TransactionQuery;
  onChange: (value: TransactionQuery) => void;
  timeZone: string;
}

/** Nothing changes until the person applies it. */
export function ActivityFilters({ value, onChange, timeZone }: ActivityFiltersProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const accounts = useAccounts().data ?? [];
  const categories = useCategories().data ?? [];
  const used = Object.keys(toChips(value)).length;
  const set = (next: TransactionQuery) => setDraft((now) => ({ ...now, ...next }));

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
            <Button variant="ghost" onClick={() => setDraft({ q: value.q })}>
              Clear all
            </Button>
            <Button type="submit" form="activity-filters" variant="primary">
              Show results
            </Button>
          </>
        }
      >
        <form
          id="activity-filters"
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            onChange(draft);
            setOpen(false);
          }}
        >
          <FormField label="Type">
            {(control) => <Select {...control} clearable placeholder="Any" options={typeOptions} value={draft.type} onChange={(type) => set({ type })} />}
          </FormField>
          <FormField label="Account">
            {(control) => (
              <Select
                {...control}
                clearable
                placeholder="Any"
                options={accounts.map(({ id, name, kind }) => ({ value: id, label: name, icon: accountIcon[kind] }))}
                value={draft.account_id}
                onChange={(account_id) => set({ account_id })}
              />
            )}
          </FormField>
          <FormField label="Category">
            {(control) => (
              <Select
                {...control}
                clearable
                placeholder="Any"
                options={categories.map(({ id, name, direction }) => ({ value: id, label: name, hint: direction === 'in' ? 'Income' : 'Expense' }))}
                value={draft.category_id}
                onChange={(category_id) => set({ category_id })}
              />
            )}
          </FormField>
          <FormField label="Date">
            {(control) => (
              <DateRangePicker
                {...control}
                clearable
                placeholder="Any time"
                timeZone={timeZone}
                value={draft.from && draft.to ? { from: draft.from, to: draft.to } : undefined}
                onChange={(period) => set({ from: period?.from, to: period?.to })}
              />
            )}
          </FormField>
          <SwitchRow
            label="Show corrections"
            hint="Cancelled entries and what cancelled them"
            checked={draft.corrections === true}
            onChange={(corrections) => set({ corrections: corrections || undefined })}
          />
        </form>
      </SidePanel>
    </>
  );
}
