import { useState } from 'react';
import { StatusText, type StatusTone } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useMe } from '@/features/identity/queries';
import type { Account, Category } from '@/features/ledger/api';
import { momentText } from '@/features/ledger/moments';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import type { ImportRow } from './api';
import { optionsFor, type Choice, type Choices } from './import-rows';

const STEP = 100;
const status: Record<ImportRow['kind'], { label: string; tone: StatusTone }> = {
  new: { label: 'New', tone: 'info' },
  recorded: { label: 'Already recorded', tone: 'success' },
  same: { label: 'Is this the same?', tone: 'warning' },
  transfer: { label: 'One transfer?', tone: 'warning' },
};

interface ImportRowsProps {
  rows: ImportRow[];
  accountId: string;
  accounts: Account[];
  categories: Category[];
  choices: Choices;
  disabled: boolean;
  onChoose: (line: number, choice: Choice) => void;
}

export function ImportRows({ rows, accountId, accounts, categories, choices, disabled, onChoose }: ImportRowsProps) {
  const zone = useMe().time_zone;
  const [shown, setShown] = useState(STEP);
  return (
    <>
      <ul aria-label="Rows of the statement" className="divide-y divide-line border-b border-line">
        {rows.slice(0, shown).map((row) => {
          const { label, tone } = status[row.kind];
          const left = (choices[row.line] ?? 'leave') === 'leave';
          return (
            <li key={row.line} className="grid gap-x-6 gap-y-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_9rem_15rem] sm:items-center sm:px-6">
              <div className="flex min-w-0 items-start justify-between gap-4 sm:contents">
                <div className="min-w-0">
                  <p className={cn('truncate font-medium', left && 'text-muted')}>{row.details || 'No details'}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Row {row.line}, {momentText(row.occurred_at, zone)}
                  </p>
                  {row.transaction && row.kind !== 'recorded' && (
                    <p className="mt-0.5 text-[13px]">
                      <span className="text-muted">Recorded: </span>
                      {[row.transaction.payee || row.transaction.category?.name, row.transaction.account?.name, momentText(row.transaction.occurred_at, zone)].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className={cn('font-semibold tabular-nums', row.amount > 0 && 'text-success')}>{moneyText(row.amount, { signed: true })}</p>
                  <StatusText status={row.kind} label={label} tone={tone} className="text-[13px]" />
                </div>
              </div>
              {row.kind !== 'recorded' && (
                <Select
                  aria-label={`What to do with row ${row.line}`}
                  disabled={disabled}
                  options={optionsFor(row, accountId, accounts, categories)}
                  display={({ label: text, group }) => (group?.startsWith('Transfer') ? `${group} ${text}` : text)}
                  value={choices[row.line] ?? 'leave'}
                  onChange={(value) => onChoose(row.line, (value ?? 'leave') as Choice)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > shown && (
        <div className="px-4 py-4 text-center sm:px-6">
          <Button onClick={() => setShown(shown + STEP)}>Show more</Button>
          <p className="mt-2 text-[13px] text-muted tabular-nums">
            {shown} of {rows.length}
          </p>
        </div>
      )}
    </>
  );
}
