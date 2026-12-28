import { useMemo, useState, type ReactNode } from 'react';
import { useMe } from '@/features/identity/queries';
import type { Transaction } from './api';
import { draftFrom, newDraft, type Draft, type Propose } from './entry';
import { EntryContext, type EntryActions } from './entry-context';
import { EntryDetail } from './EntryDetail';
import { EntryPanel } from './EntryPanel';

interface Form {
  start: Draft;
  /** The entry that is being corrected. */
  original?: Transaction;
}

/** Holds the Add form and the entry detail once, so every page can open them. */
export function EntryProvider({ children, propose }: { children: ReactNode; propose?: Propose }) {
  const zone = useMe().time_zone;
  const [form, setForm] = useState<Form>();
  const [formOpen, setFormOpen] = useState(false);
  const [shown, setShown] = useState<Transaction>();
  const [detailOpen, setDetailOpen] = useState(false);

  const actions = useMemo<EntryActions>(() => {
    const open = (next: Form) => {
      setDetailOpen(false);
      setForm(next);
      setFormOpen(true);
    };
    return {
      add: (start) => open({ start: newDraft(zone, start) }),
      correct: (original, change) => open({ start: { ...draftFrom(original, zone), ...change }, original }),
      show: (entry) => {
        setShown(entry);
        setDetailOpen(true);
      },
    };
  }, [zone]);

  return (
    <EntryContext value={actions}>
      {children}
      {shown && <EntryDetail entry={shown} open={detailOpen} onOpenChange={setDetailOpen} />}
      {form && <EntryPanel key={form.start.clientId} {...form} propose={propose} open={formOpen} onOpenChange={setFormOpen} />}
    </EntryContext>
  );
}
