import { DatePicker } from '@/components/ui/DatePicker';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useMe } from '@/features/identity/queries';
import { accountIcon } from '@/features/ledger/kinds';
import { useAccounts } from '@/features/ledger/queries';
import { today, type Day } from '@/lib/dates';
import { moneyText } from '@/lib/money';

interface FieldProps<Value> {
  label: string;
  hint?: string;
  error?: string;
  value: Value;
  onChange: (value: Value) => void;
}

/** The one large amount that a form is about. */
export function AmountField({ label, hint, error, value, onChange }: FieldProps<string>) {
  const { currency } = useMe();
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => (
        <MoneyInput {...control} data-autofocus currency={currency} value={value} onChange={onChange} className="h-16 text-3xl font-semibold tracking-tight sm:h-16 sm:text-3xl" />
      )}
    </FormField>
  );
}

export function MoneyField({ label, hint, error, value, onChange }: FieldProps<string>) {
  const { currency } = useMe();
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => <MoneyInput {...control} currency={currency} value={value} onChange={onChange} />}
    </FormField>
  );
}

export function TextField({ label, hint, error, value, onChange, max = 100 }: FieldProps<string> & { max?: number }) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => <Input {...control} autoComplete="off" maxLength={max} value={value} onChange={(event) => onChange(event.target.value)} />}
    </FormField>
  );
}

export function NoteField({ error, value, onChange, max = 500 }: Omit<FieldProps<string>, 'label'> & { max?: number }) {
  return (
    <FormField label="Note" error={error}>
      {(control) => <Textarea {...control} maxLength={max} value={value} onChange={(event) => onChange(event.target.value)} />}
    </FormField>
  );
}

export function DayField({ label, hint, error, value, onChange, past = false }: FieldProps<Day | undefined> & { past?: boolean }) {
  const { time_zone } = useMe();
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => <DatePicker {...control} timeZone={time_zone} max={past ? today(time_zone) : undefined} value={value} onChange={onChange} />}
    </FormField>
  );
}

/** Accounts with the figure that matters for this form. */
export function AccountField({
  label,
  error,
  value,
  onChange,
  figure = ({ balance }) => balance,
}: FieldProps<string | undefined> & { figure?: (account: { id: string; balance: number; free: number }) => number }) {
  const accounts = (useAccounts().data ?? []).filter(({ archived_at }) => !archived_at);
  return (
    <FormField label={label} error={error}>
      {(control) => (
        <Select
          {...control}
          options={accounts.map((account) => ({ value: account.id, label: account.name, icon: accountIcon[account.kind], hint: moneyText(figure(account)) }))}
          value={value}
          onChange={onChange}
        />
      )}
    </FormField>
  );
}
