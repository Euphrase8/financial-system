import { format } from '@/app/product';
import { moneyText } from '@/lib/money';
import type { Account } from './api';

/** When the records were last compared with the real balance, and whether they matched. */
export function CheckState({ account: { last_check: check } }: { account: Account }) {
  if (!check) return 'Not checked yet';
  if (check.difference === 0) return `Matched ${format.ago(check.checked_at)}`;
  return (
    <span className="font-medium text-warning">
      {moneyText(Math.abs(check.difference))} {check.difference < 0 ? 'missing' : 'extra'} at the last check
    </span>
  );
}
