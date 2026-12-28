import { SwitchRow } from '@/components/ui/Switch';
import { AccountField, AmountField, DayField, MoneyField } from '@/features/ledger/fields';
import type { Errors } from './FormPanel';
import type { usePayment } from './use-payment';

interface PaymentFieldsProps {
  payment: ReturnType<typeof usePayment>;
  errors: Errors;
  accountLabel: string;
  amountHint?: string;
  /** Whether a transfer fee can come on top. */
  fee?: boolean;
  /** Whether it can be from before the app was used. */
  before?: boolean;
}

export function PaymentFields({ payment: { values, change }, errors, accountLabel, amountHint, fee = false, before = false }: PaymentFieldsProps) {
  return (
    <>
      <AmountField label="Amount" hint={amountHint} error={errors.amount} value={values.amount} onChange={(amount) => change({ amount })} />
      {before && (
        <SwitchRow
          label="This was before I used the app"
          hint="Your balances already include it, so they do not change"
          checked={values.before}
          onChange={(next) => change({ before: next })}
        />
      )}
      {!values.before && <AccountField label={accountLabel} error={errors.account_id} value={values.account} onChange={(account) => change({ account })} />}
      {fee && !values.before && <MoneyField label="Fee" error={errors.fee} value={values.fee} onChange={(next) => change({ fee: next })} />}
      <DayField label="Date" error={errors.occurred_at} past value={values.day} onChange={(day) => day && change({ day })} />
    </>
  );
}
