import type { Transaction } from '@/features/ledger/api';
import type { EntryBody } from '@/features/ledger/api';
import { api, apiFile, type Single } from '@/lib/api';
import { uploadFile, type UploadContext } from '@/lib/upload';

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

/** Where each fact stands in the file, from 0. Minus one is not in the file. */
export interface Columns {
  header: number;
  date: number;
  details: number;
  reference: number;
  debit: number;
  credit: number;
  amount: number;
  balance: number;
}

export interface ImportRow {
  line: number;
  occurred_at: string;
  details: string;
  reference: string;
  /** Plus is money in. */
  amount: number;
  kind: 'new' | 'recorded' | 'same' | 'transfer';
  category_id: string;
  transaction: Transaction | null;
}

export interface ImportAnswer {
  columns: Columns;
  /** False asks for the columns. */
  clear: boolean;
  headings: string[];
  sample: string[][];
  rows: ImportRow[];
  /** While there is one, nothing can be imported. */
  errors: { line: number; message: string }[];
  closing: { balance: number; at: string } | null;
}

export interface ImportBody {
  account_id: string;
  rows: (EntryBody & { line: number; corrects?: string })[];
  closing?: { client_id: string; balance: number; at: string };
}

export interface Attachment {
  id: string;
  file_name: string;
  content_type: string;
  size: number;
  created_at: string;
}

export type FileOwner = { transaction_id: string } | { investment_id: string };

const alone = (): UploadContext => ({ onProgress: () => undefined, signal: new AbortController().signal });

export const captureApi = {
  preview: async (file: File, account_id: string, columns?: Columns) =>
    (await uploadFile<Single<ImportAnswer>>('/capture/import', file, { ...alone(), fields: { account_id, ...(columns ? { columns: JSON.stringify(columns) } : {}) } })).data,
  save: async (body: ImportBody) =>
    (await api<Single<{ saved: number; difference: number | null }>>('/capture/import/save', { method: 'POST', body, timeoutMs: 60_000 })).data,
  files: async (owner: FileOwner, signal?: AbortSignal) => (await api<Single<Attachment[]>>('/attachments', { query: { ...owner }, signal })).data,
  attach: async (file: File, client_id: string, owner: FileOwner, context = alone()) =>
    (await uploadFile<Single<Attachment>>('/attachments', file, { ...context, fields: { client_id, ...owner } })).data,
  openFile: (id: string) => apiFile(`/attachments/${id}`),
  removeFile: (id: string) => api<undefined>(`/attachments/${id}`, { method: 'DELETE' }),
  paste: async (text: string) => (await api<Single<PasteResult>>('/capture/sms', { method: 'POST', body: { text } })).data,
  messages: async (signal?: AbortSignal) => (await api<Single<Message[]>>('/capture/messages', { signal })).data,
  ignore: (id: string) => api<undefined>(`/capture/messages/${id}/ignore`, { method: 'POST' }),
  link: async (id: string, transaction_id: string) =>
    (await api<Single<Transaction>>(`/capture/messages/${id}/link`, { method: 'POST', body: { transaction_id } })).data,
};
