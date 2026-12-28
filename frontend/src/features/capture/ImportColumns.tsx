import { useState } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { Input } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import type { Columns, ImportAnswer } from './api';
import { isComplete } from './import-rows';

const fields: { id: Exclude<keyof Columns, 'header'>; label: string }[] = [
  { id: 'date', label: 'Date' },
  { id: 'details', label: 'Details' },
  { id: 'debit', label: 'Money out' },
  { id: 'credit', label: 'Money in' },
  { id: 'amount', label: 'Amount with sign' },
  { id: 'reference', label: 'Reference' },
  { id: 'balance', label: 'Balance' },
];

interface ImportColumnsProps {
  answer: ImportAnswer;
  onRead: (columns: Columns) => Promise<unknown>;
}

/** Names the columns when the file does not say it clearly. */
export function ImportColumns({ answer, onRead }: ImportColumnsProps) {
  const [columns, setColumns] = useState<Columns>({ ...answer.columns, header: Math.max(0, answer.columns.header) });
  const [heading, setHeading] = useState(String(columns.header + 1));
  const row = Math.round(Number(heading));
  const moved = row !== columns.header + 1;
  const options = answer.headings.map((name, index) => ({ value: String(index), label: name.trim() || `Column ${index + 1}` }));
  return (
    <section aria-label="Columns" className="border-b border-line px-4 py-6 sm:px-6">
      <h2 className="font-semibold">Which column is which?</h2>
      <p className="mt-1 text-[13px] text-muted">Choose the date, and money out with money in, or one amount with a sign.</p>
      <ul className="mt-4 max-w-2xl divide-y divide-line border-y border-line">
        <li className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-4 py-2.5">
          <label htmlFor="heading-row">Row with the headings</label>
          <Input id="heading-row" inputMode="numeric" value={heading} onChange={(event) => setHeading(event.target.value.replace(/\D/g, '').slice(0, 2))} />
        </li>
        {!moved &&
          fields.map(({ id, label }) => (
            <li key={id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center gap-4 py-2.5">
              <span className="min-w-0">
                {label}
                <span className="block truncate text-[13px] text-muted">{columns[id] >= 0 && answer.sample.map((cells) => cells[columns[id]]).find(Boolean)}</span>
              </span>
              <Select
                aria-label={`Column for ${label}`}
                clearable
                placeholder="Not in the file"
                options={options}
                value={columns[id] < 0 ? undefined : String(columns[id])}
                onChange={(value) => setColumns((now) => ({ ...now, [id]: value === undefined ? -1 : Number(value) }))}
              />
            </li>
          ))}
      </ul>
      <ActionButton
        variant="primary"
        className="mt-5 max-sm:h-12 max-sm:w-full"
        disabled={moved ? row < 1 || row > 60 : !isComplete(columns)}
        // Another heading row has other columns, so the choice starts again.
        action={() => onRead(moved ? { header: row - 1, date: -1, details: -1, reference: -1, debit: -1, credit: -1, amount: -1, balance: -1 } : columns)}
        loadingText="Reading"
        successText="Read"
      >
        {moved ? 'Use this row' : 'Read rows'}
      </ActionButton>
    </section>
  );
}
