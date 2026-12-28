import { ShareBar } from '@/components/charts/ShareBar';
import type { Account } from '@/features/ledger/api';
import { moneyText } from '@/lib/money';
import type { Held } from './api';
import { useGoals, useInvestments } from './queries';

/** What an account holds: free money, akiba and money for investments. */
export function AccountSplit({ account }: { account: Account }) {
  const goals = useGoals().data;
  const investments = useInvestments().data;
  if (account.set_aside <= 0 || !goals || !investments) return null;
  const here = (list: { accounts: Held[] }[]) =>
    list.flatMap(({ accounts }) => accounts).reduce((sum, { account_id, amount }) => sum + (account_id === account.id ? amount : 0), 0);
  const parts = [
    { label: 'Free to spend', value: account.free, color: 'var(--chart-1)' },
    { label: 'Akiba', value: here(goals), color: 'var(--chart-2)' },
    { label: 'For investments', value: here(investments), color: 'var(--chart-3)' },
  ].filter(({ label, value }) => value !== 0 || label === 'Free to spend');
  return (
    <section aria-label="What is free" className="border-b border-line px-4 py-6 sm:px-6">
      <ShareBar parts={parts} format={(value) => moneyText(value)} formatShare={(share) => `${Math.round(share * 100)}%`} />
      {account.free < 0 && <p className="mt-3 text-[13px] text-danger">More is set aside than the account holds. Release some, or check for a missing entry.</p>}
    </section>
  );
}
