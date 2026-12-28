import { createContext, use } from 'react';
import type { Transaction } from './api';
import type { Draft } from './entry';

export interface EntryActions {
  /** Opens the Add form, with some answers already known. `onSaved` gets the new entry. */
  add: (start?: Partial<Draft>, onSaved?: (entry: Transaction) => void) => void;
  /** `change` is what is already known to be different. */
  correct: (entry: Transaction, change?: Partial<Draft>) => void;
  show: (entry: Transaction) => void;
}

export const EntryContext = createContext<EntryActions | null>(null);

export function useEntries(): EntryActions {
  const actions = use(EntryContext);
  if (!actions) throw new Error('useEntries needs EntryProvider above it');
  return actions;
}
