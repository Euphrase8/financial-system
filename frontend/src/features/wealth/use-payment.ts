import { useState } from 'react';
import { useMe } from '@/features/identity/queries';
import { momentFor } from '@/features/ledger/moments';
import { useAccounts } from '@/features/ledger/queries';
import { today, type Day } from '@/lib/dates';
import { toMinor } from '@/lib/money';
import type { PaymentBody } from './api';
import type { Errors } from './FormPanel';

interface Payment {
  amount: string;
  fee: string;
  account?: string;
  day: Day;
  before: boolean;
}

/** Money that moves for an investment or a debt. */
export function usePayment(clientId: string, start: Partial<Payment> = {}) {
  const zone = useMe().time_zone;
  const first = useAccounts().data?.find(({ archived_at }) => !archived_at)?.id;
  const [typed, setTyped] = useState<Payment>({ amount: start.amount ?? '', fee: '', account: start.account, day: today(zone), before: false });
  const values = { ...typed, account: typed.account ?? first };
  return {
    values,
    change: (next: Partial<Payment>) => setTyped((now) => ({ ...now, ...next })),
    check: (): Errors => ({
      amount: toMinor(values.amount) > 0 ? undefined : 'Type the amount',
      account_id: values.before || values.account ? undefined : 'Choose an account',
    }),
    body: (note = ''): PaymentBody => ({
      client_id: clientId,
      amount: toMinor(values.amount),
      fee: values.before ? 0 : toMinor(values.fee),
      account_id: values.before ? '' : (values.account ?? ''),
      ...(values.before ? { before: true } : {}),
      occurred_at: momentFor(values.day, zone),
      note,
    }),
  };
}
