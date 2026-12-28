import { api, type Single } from '@/lib/api';

export const ranges = { '7d': '7 days', '30d': '30 days', '90d': '90 days', '12m': '12 months' } as const;
export type Range = keyof typeof ranges;

export interface Figure {
  label: string;
  value: number;
  /** The same length of time just before. */
  previous: number;
  unit: 'money' | 'count';
  downIsGood?: boolean;
  trend: number[];
}

/**
 * One answer for the whole page, so every panel covers the same period and the
 * totals agree. The server applies the user's data scope before it adds anything up.
 */
export interface DashboardData {
  /** Positions along the bottom of every chart, in the user's time zone. Each is unique. */
  labels: string[];
  lead: Figure & { before: number[] };
  figures: Figure[];
  flow: { title: string; series: { name: string; values: number[] }[] };
  mix: { title: string; parts: { label: string; value: number; to?: string }[] };
  rankings: { title: string; rows: { label: string; value: number; to?: string }[] }[];
  attention: { label: string; count: number; to: string }[];
}

export type LoadDashboard = (range: Range, signal: AbortSignal) => Promise<DashboardData>;

export const loadDashboard: LoadDashboard = async (range, signal) =>
  (await api<Single<DashboardData>>('/dashboard', { query: { range }, signal })).data;
