import { Building2, CarFront, ChartLine, House, LandPlot, Package, type LucideIcon } from 'lucide-react';
import type { Account } from '@/features/ledger/api';
import type { DraftShare } from '@/features/ledger/entry';
import { formatDay, type Day } from '@/lib/dates';
import { fromMinor } from '@/lib/money';
import type { Debt, Goal, Investment, InvestmentKind, Step } from './api';

export const investmentKinds: Record<InvestmentKind, { label: string; icon: LucideIcon }> = {
  land: { label: 'Land', icon: LandPlot },
  house: { label: 'House', icon: House },
  car: { label: 'Car', icon: CarFront },
  business: { label: 'Business', icon: Building2 },
  shares: { label: 'Shares', icon: ChartLine },
  other: { label: 'Other', icon: Package },
};

export const dayText = (day: Day) => formatDay(day, 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const isReached = ({ target, held }: Goal) => target !== null && held >= target;

const sum = <T>(list: T[], read: (item: T) => number) => list.reduce((total, item) => total + read(item), 0);

/** Total money, plus what investments are worth, plus what others owe, less what you owe. */
export function netWorth(accounts: Account[], investments: Investment[], debts: Debt[]) {
  const money = sum(accounts, ({ balance }) => balance);
  const invested = sum(investments.filter(({ archived_at }) => !archived_at), ({ value }) => value);
  const owedToYou = sum(debts.filter(({ direction }) => direction === 'lent'), ({ outstanding }) => outstanding);
  const youOwe = sum(debts.filter(({ direction }) => direction === 'borrowed'), ({ outstanding }) => outstanding);
  return { money, invested, owedToYou, youOwe, total: money + invested + owedToYou - youOwe };
}

/** The same steps as the server runs: in order, percents of the full income in whole shillings. */
export function distribute(amount: number, steps: Step[]): DraftShare[] {
  let left = amount;
  return steps.flatMap(({ goal_id, investment_id, name, mode, value }) => {
    // Split first, so that the product stays an exact number.
    const part = Math.floor(amount / 10_000) * value + Math.floor(((amount % 10_000) * value) / 10_000);
    const share = Math.min(mode === 'percent' ? part - (part % 100) : value, left);
    left -= share;
    return share > 0 ? [{ goal_id: goal_id ?? undefined, investment_id: investment_id ?? undefined, name, amount: fromMinor(share) }] : [];
  });
}
