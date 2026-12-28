import { api, apiFile, type Single } from '@/lib/api';
import type { Day } from '@/lib/dates';

export type StatementType = 'account' | 'all' | 'month' | 'investment' | 'akiba' | 'fees' | 'debts';
export type FileFormat = 'pdf' | 'xlsx' | 'csv';

export interface StatementQuery {
  type: StatementType;
  id?: string;
  from: Day;
  to: Day;
}

export type Cell = string | number | null;

export interface ReportColumn {
  key: string;
  label: string;
  kind: 'text' | 'moment' | 'money';
}

/** One shape for the screen and for every file. Amounts are minor units. */
export interface Report {
  type: StatementType;
  title: string;
  currency: string;
  from: Day;
  to: Day;
  summary: { label: string; amount: number }[];
  columns: ReportColumn[];
  /** The first 500. The files have all of them. */
  rows: Cell[][];
  totals: Cell[];
  row_count: number;
}

export const statementsApi = {
  preview: async ({ type, ...query }: StatementQuery, signal?: AbortSignal) => (await api<Single<Report>>(`/statements/${type}`, { query, signal })).data,
  file: ({ type, ...query }: StatementQuery, format: FileFormat) => apiFile(`/statements/${type}/export`, { query: { ...query, format } }),
};
