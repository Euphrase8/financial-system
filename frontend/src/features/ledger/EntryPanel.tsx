import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SidePanel } from '@/components/ui/SidePanel';
import { Tabs } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { ApiError } from '@/lib/api';
import { newId } from '@/lib/id';
import { toMinor } from '@/lib/money';
import { useStored } from '@/lib/use-stored';
import { isUnreachable } from '@/lib/device';
import { ledgerApi, type EntryType, type Transaction } from './api';
import { checkDraft, isSalary, toBody, withDefaults, type Draft, type DraftErrors, type LastUsed, type Propose } from './entry';
import { EntryFields } from './EntryFields';
import { IncomeShares } from './IncomeShares';
import { useAccounts, useCategories, useLedgerWrite } from './queries';
import { drop, hold, isSameEntry } from './waiting';

interface EntryPanelProps {
  start: Draft;
  original?: Transaction;
  /** Without it nothing is set aside from an income. */
  propose?: Propose;
  onSaved?: (entry: Transaction) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const types: { id: EntryType; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfer' },
];

export function EntryPanel({ start, original, propose, onSaved, open, onOpenChange }: EntryPanelProps) {
  const me = useMe();
  const zone = me.time_zone;
  const accounts = (useAccounts().data ?? []).filter(({ archived_at }) => !archived_at);
  const categories = (useCategories().data ?? []).filter(({ archived_at }) => !archived_at);
  const [last, setLast] = useStored<LastUsed>('last-entry', {});
  const [typed, setTyped] = useState(start);
  const [errors, setErrors] = useState<DraftErrors>({});
  const direction = typed.type === 'income' ? 'in' : 'out';
  const choices = categories.filter((category) => category.direction === direction);
  const draft = withDefaults(typed, last, accounts, choices.map(({ id }) => id));

  const amount = toMinor(draft.amount);
  const salary = isSalary(draft, choices.find(({ id }) => id === draft.category)?.name);
  const proposed = draft.type === 'income' && !original && amount > 0 ? (propose?.(amount, salary ? 'salary' : 'income') ?? []) : [];
  const shares = proposed.length > 0 ? (draft.shares ?? proposed) : [];

  const save = useLedgerWrite((body: ReturnType<typeof toBody>) => (original ? ledgerApi.correct(original.id, body) : ledgerApi.record(body)));
  const { state, run } = useAction(
    async () => {
      const body = toBody(draft, zone, shares);
      const saved = await save.mutateAsync(body).catch(async (error: unknown) => {
        // Only a new entry can wait. A correction needs the entry as it is now.
        if (original || draft.type === 'opening' || onSaved || !isUnreachable(error)) throw error;
        await hold(me.id, body, draft).catch(() => {
          throw error;
        });
        toast.success('Waiting to send', { description: 'It is recorded when the connection returns.' });
        return undefined;
      });
      if (saved) await drop(me.id, body.client_id);
      if (saved && !isSameEntry(saved, body)) {
        // An earlier try did arrive, and these are its amounts. Nothing was recorded twice.
        setTyped({ ...draft, clientId: newId() });
        throw new Error('Your first try was saved after all. Close this and correct it in Activity.');
      }
      if (saved) onSaved?.(saved);
      if (!original && !draft.plan && draft.type !== 'opening') {
        setLast({ ...last, [draft.type]: { account: draft.account, toAccount: draft.toAccount, category: draft.category } });
      }
    },
    {
      holdMs: 700,
      onDone: () => onOpenChange(false),
      onError: (error) => {
        if (error instanceof ApiError && Object.keys(error.fields).length > 0) setErrors(error.fields);
        else setErrors({ form: error instanceof ApiError || !(error instanceof Error) ? messageFor(error) : error.message });
      },
    },
  );

  const change = (values: Partial<Draft>) => {
    setTyped((now) => {
      // Another amount or category is another proposal. Switched off stays off.
      const again = ('amount' in values || 'category' in values || 'type' in values) && now.shares && now.shares.length > 0;
      return { ...now, ...(again ? { shares: undefined } : {}), ...values };
    });
    setErrors({});
  };
  const fields = (
    <form
      id="entry"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const found = checkDraft(draft);
        if (shares.reduce((sum, share) => sum + toMinor(share.amount), 0) > amount) found.distribution = 'This sets aside more than the income';
        setErrors(found);
        if (Object.keys(found).length === 0) void run();
      }}
    >
      <EntryFields {...{ draft, errors, accounts, categories: choices, change }} correcting={original !== undefined}>
        {proposed.length > 0 && (
          <IncomeShares
            {...{ amount, shares }}
            on={shares.length > 0}
            error={errors.distribution}
            onToggle={(on) => change({ shares: on ? undefined : [] })}
            onChange={(next) => change({ shares: next })}
          />
        )}
      </EntryFields>
    </form>
  );

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={original ? 'Correct entry' : 'Add'}
      footer={
        <Button type="submit" form="entry" variant="primary" state={state} loadingText="Saving" successText="Saved" className="max-sm:h-12 max-sm:w-full">
          {original ? 'Save correction' : 'Save'}
        </Button>
      }
    >
      {draft.type === 'opening' ? (
        fields
      ) : (
        <Tabs
          label="Type of entry"
          className="-mt-3 mb-6"
          value={draft.type}
          onChange={(type) => change({ type: type as EntryType, plan: undefined })}
          tabs={types.map((type) => ({ ...type, content: fields }))}
        />
      )}
    </SidePanel>
  );
}
