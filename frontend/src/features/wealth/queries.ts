import { useQuery } from '@tanstack/react-query';
import { orKept } from '@/lib/device';
import { wealthApi } from './api';

/** Below the ledger, because entries change what is set aside, paid in and owed. */
const root = ['ledger', 'wealth'] as const;

export const useGoals = () => useQuery({ queryKey: [...root, 'goals'], queryFn: ({ signal }) => wealthApi.goals(signal) });
export const useGoal = (id: string) => useQuery({ queryKey: [...root, 'goals', id], queryFn: ({ signal }) => wealthApi.goal(id, signal) });
export const useInvestments = () => useQuery({ queryKey: [...root, 'investments'], queryFn: ({ signal }) => wealthApi.investments(signal) });
export const useInvestment = (id: string) => useQuery({ queryKey: [...root, 'investments', id], queryFn: ({ signal }) => wealthApi.investment(id, signal) });
export const useDebts = () => useQuery({ queryKey: [...root, 'debts'], queryFn: ({ signal }) => wealthApi.debts(signal) });
export const useRules = () => useQuery({ queryKey: [...root, 'rules'], queryFn: ({ signal }) => orKept('rules', () => wealthApi.rules(signal)) });
