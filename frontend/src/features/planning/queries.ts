import { useQuery } from '@tanstack/react-query';
import { planningApi, type Month } from './api';

/** Below the ledger, because every entry can settle a bill and changes daily use. */
const root = ['ledger', 'plan'] as const;

export const useMonth = (month: Month) => useQuery({ queryKey: [...root, 'month', month], queryFn: ({ signal }) => planningApi.month(month, signal) });
export const usePlanItems = () => useQuery({ queryKey: [...root, 'items'], queryFn: ({ signal }) => planningApi.all(signal) });
export const useDaily = () => useQuery({ queryKey: [...root, 'daily'], queryFn: ({ signal }) => planningApi.daily(signal) });
