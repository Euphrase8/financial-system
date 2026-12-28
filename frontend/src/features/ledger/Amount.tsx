import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import type { Transaction } from './api';
import { isGain } from './kinds';

/** Signed by what it did to the person's money. A transfer moved it, so it has no sign. */
export function Amount({ entry, currency, inAccount = false }: { entry: Transaction; currency?: string; inAccount?: boolean }) {
  // Money from before the app was used changed no account.
  const moved = (entry.type === 'transfer' && !inAccount) || !entry.account;
  const value = moved ? entry.amount : entry.change;
  const out = entry.voided_at || entry.type === 'reversal';
  return (
    <span className={cn('whitespace-nowrap tabular-nums', isGain(entry) && 'text-success', out && 'text-muted', entry.voided_at && 'line-through')}>
      {moneyText(value, { currency, signed: !moved })}
    </span>
  );
}
