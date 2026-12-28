import type { Transaction } from '@/features/ledger/api';
import { api, type Single } from '@/lib/api';

/** What a message says. What was not found is empty. Amounts are minor units. */
export interface Reading {
  provider: string;
  direction: 'in' | 'out' | '';
  amount: number;
  fee: number;
  levy: number;
  balance: number | null;
  reference: string;
  occurred_at: string | null;
  has_time: boolean;
  other_party: string;
}

export interface Message {
  id: string;
  body: string;
  created_at: string;
  reading: Reading;
  kind: 'new' | 'recorded' | 'same' | 'transfer' | 'unclear';
  account_id: string;
  to_account_id: string;
  category_id: string;
  /** For recorded, same and transfer: the entry that exists. */
  transaction: Transaction | null;
  /** The message of the other account, for one transfer. */
  other: Message | null;
  ready: boolean;
}

export interface PasteResult {
  added: number;
  known: number;
  recorded: number;
  refused: number;
  too_long: number;
}

export const captureApi = {
  paste: async (text: string) => (await api<Single<PasteResult>>('/capture/sms', { method: 'POST', body: { text } })).data,
  messages: async (signal?: AbortSignal) => (await api<Single<Message[]>>('/capture/messages', { signal })).data,
  ignore: (id: string) => api<undefined>(`/capture/messages/${id}/ignore`, { method: 'POST' }),
  link: async (id: string, transaction_id: string) =>
    (await api<Single<Transaction>>(`/capture/messages/${id}/link`, { method: 'POST', body: { transaction_id } })).data,
};
