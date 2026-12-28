import type { StatusTone } from '@/components/shared/StatusText';
import { formatDay, type Day } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import type { Answer, SavedQuestion, Verdict } from './api';

export const dayText = (day: Day) => formatDay(day, 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const verdicts: Record<Verdict, { title: string; line: string; tone: StatusTone }> = {
  safe: { title: 'Yes, you can buy it', line: 'You stay above your emergency minimum.', tone: 'success' },
  tight: { title: 'Only with emergency money', line: 'Bills and akiba stay safe, but you go below your emergency minimum.', tone: 'warning' },
  not_yet: { title: 'Not yet', line: 'It would use money for bills, akiba or investment.', tone: 'danger' },
};

/** Said first when the plan is short even without the purchase. */
export function shortAnyway({ lowest_without: { on, free }, emergency }: Answer): string | undefined {
  if (free >= emergency) return undefined;
  return `Without buying anything, you reach ${moneyText(free)} on ${dayText(on)}. That is ${free < 0 ? 'below zero' : 'below your emergency minimum'}.`;
}

export function firstSafe({ first_safe_on, monthly_change, today }: Answer): string {
  if (first_safe_on) return first_safe_on === today ? 'Today' : dayText(first_safe_on);
  if (monthly_change < 0) return `None within a year. Each month ${moneyText(-monthly_change)} more goes out than comes in.`;
  return `None within a year. You keep about ${moneyText(monthly_change)} a month.`;
}

/** Which account can pay, or what to move first. */
export function payWith({ accounts, transfers, amount, fee }: Answer): string {
  const best = accounts[0];
  if (!best) return 'Add an account first';
  if (best.enough) return `${best.name}, ${moneyText(best.free)} free`;
  if (transfers.length > 0) return `Move ${transfers.map((move) => `${moneyText(move.amount)} from ${move.from}`).join(' and ')} to ${transfers[0]?.to}`;
  const free = accounts.reduce((sum, account) => sum + Math.max(0, account.free), 0);
  return `${moneyText(amount + fee - free)} more is needed in your accounts`;
}

export function reminder({ verdict_today, safe_from }: SavedQuestion): { label: string; tone: StatusTone } {
  if (verdict_today === 'safe') return { label: 'Safe to buy now', tone: 'success' };
  if (safe_from) return { label: `Safe from ${dayText(safe_from)}`, tone: 'info' };
  return { label: 'No safe day within a year', tone: 'neutral' };
}
