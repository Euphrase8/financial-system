import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SidePanel } from '@/components/ui/SidePanel';
import { Tabs } from '@/components/ui/Tabs';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { ApiError } from '@/lib/api';
import { newId } from '@/lib/id';
import { useStored } from '@/lib/use-stored';
import { ledgerApi, type EntryType, type Transaction } from './api';
import { checkDraft, toBody, withDefaults, type Draft, type DraftErrors, type LastUsed } from './entry';
import { EntryFields } from './EntryFields';
import { useAccounts, useCategories, useLedgerWrite } from './queries';

interface EntryPanelProps {
  start: Draft;
  original?: Transaction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const types: { id: EntryType; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfer' },
];

export function EntryPanel({ start, original, open, onOpenChange }: EntryPanelProps) {
  const zone = useMe().time_zone;
  const accounts = (useAccounts().data ?? []).filter(({ archived_at }) => !archived_at);
  const categories = (useCategories().data ?? []).filter(({ archived_at }) => !archived_at);
  const [last, setLast] = useStored<LastUsed>('last-entry', {});
  const [typed, setTyped] = useState(start);
  const [errors, setErrors] = useState<DraftErrors>({});
  const direction = typed.type === 'income' ? 'in' : 'out';
  const choices = categories.filter((category) => category.direction === direction);
  const draft = withDefaults(typed, last, accounts, choices.map(({ id }) => id));

  const save = useLedgerWrite((body: ReturnType<typeof toBody>) => (original ? ledgerApi.correct(original.id, body) : ledgerApi.record(body)));
  const { state, run } = useAction(
    async () => {
      const body = toBody(draft, zone);
      const saved = await save.mutateAsync(body);
      if (saved.amount !== body.amount || saved.fee !== body.fee || saved.type !== body.type) {
        // An earlier try did arrive, and these are its amounts. Nothing was recorded twice.
        setTyped({ ...draft, clientId: newId() });
        throw new Error('Your first try was saved after all. Close this and correct it in Activity.');
      }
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
    setTyped((now) => ({ ...now, ...values }));
    setErrors({});
  };
  const fields = (
    <form
      id="entry"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const found = checkDraft(draft);
        setErrors(found);
        if (Object.keys(found).length === 0) void run();
      }}
    >
      <EntryFields {...{ draft, errors, accounts, categories: choices, change }} correcting={original !== undefined} />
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
