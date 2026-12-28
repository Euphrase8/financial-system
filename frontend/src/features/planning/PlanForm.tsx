import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select, type Option } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { SwitchRow } from '@/components/ui/Switch';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { accountIcon } from '@/features/ledger/kinds';
import { useAccounts, useCategories, useLedgerWrite } from '@/features/ledger/queries';
import { ApiError } from '@/lib/api';
import { today, type Day } from '@/lib/dates';
import { fromMinor, toMinor } from '@/lib/money';
import { planningApi, type PlanItem, type PlanKind } from './api';

interface PlanFormProps {
  kind: PlanKind;
  /** One for each time the form opens, so a retry saves once. */
  clientId: string;
  /** Given, it is changed. Missing, a new one is made. */
  item?: PlanItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const newTitle: Record<PlanKind, string> = { salary: 'New salary', income: 'New income', bill: 'New purchase or bill' };
const monthDays: Option[] = Array.from({ length: 31 }, (_, index) => ({
  value: String(index + 1),
  label: index === 30 ? 'Last day of the month' : `Day ${index + 1}`,
}));

type Repeats = 'monthly' | 'once';
/** Most purchases and salaries repeat. Other income usually comes once. */
const usually = (kind: PlanKind): Repeats => (kind === 'income' ? 'once' : 'monthly');

export function PlanForm({ kind, clientId, item, open, onOpenChange }: PlanFormProps) {
  const me = useMe();
  const now = today(me.time_zone);
  const accounts = (useAccounts().data ?? []).filter(({ id, archived_at }) => !archived_at || id === item?.account_id);
  const direction = kind === 'bill' ? 'out' : 'in';
  const categories = (useCategories().data ?? []).filter(
    (category) => category.direction === direction && !category.system && (!category.archived_at || category.id === item?.category_id),
  );
  const [title, setTitle] = useState(item?.title ?? (kind === 'salary' ? 'Salary' : ''));
  const [amount, setAmount] = useState(item ? fromMinor(item.amount) : '');
  const [repeats, setRepeats] = useState<Repeats>(item?.schedule ?? usually(kind));
  const [dueDay, setDueDay] = useState(item?.due_day ? String(item.due_day) : undefined);
  const [dueOn, setDueOn] = useState<Day | undefined>(item?.due_on ?? undefined);
  const [startsOn, setStartsOn] = useState<Day>(now);
  const [account, setAccount] = useState(item?.account_id ?? undefined);
  const [chosen, setCategory] = useState(item?.category_id ?? undefined);
  const [confirmed, setConfirmed] = useState(item?.confirmed ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // The starting categories hold one for each kind of income. The person may have renamed them.
  const likely = { salary: 'Salary', income: 'Other income', bill: undefined }[kind];
  const category = chosen ?? categories.find(({ name }) => name === likely)?.id;
  const monthly = repeats === 'monthly';

  const save = useLedgerWrite(() => {
    const values = {
      title: title.trim(),
      amount: toMinor(amount),
      ...(monthly ? { due_day: Number(dueDay) } : { due_on: dueOn }),
      ...(kind === 'income' ? { confirmed } : {}),
      account_id: account ?? '',
      category_id: category === item?.category_id ? undefined : category,
    };
    return item
      ? planningApi.change(item.id, { ...values, account_id: account === (item.account_id ?? undefined) ? undefined : values.account_id })
      : planningApi.add({ ...values, client_id: clientId, kind, schedule: repeats, ...(monthly ? { starts_on: startsOn } : {}) });
  });
  const { state, run } = useAction(() => save.mutateAsync(undefined), {
    holdMs: 700,
    onDone: () => onOpenChange(false),
    onError: (error) => setErrors(error instanceof ApiError && Object.keys(error.fields).length > 0 ? error.fields : { form: messageFor(error) }),
  });
  const submit = () => {
    const found: Record<string, string> = {
      ...(title.trim() === '' && { title: 'Name it' }),
      ...(toMinor(amount) <= 0 && { amount: 'Type the amount' }),
      ...(monthly && !dueDay && { due_day: 'Choose a day' }),
      ...(!monthly && !dueOn && { due_on: 'Choose a date' }),
      ...(!category && { category_id: 'Choose a category' }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) void run();
  };

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={item ? `Change ${item.title}` : newTitle[kind]}
      footer={
        <Button type="submit" form="plan" variant="primary" state={state} loadingText="Saving" successText="Saved" className="max-sm:h-12 max-sm:w-full">
          Save
        </Button>
      }
    >
      <form
        id="plan"
        noValidate
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <FormField label="Amount" error={errors.amount}>
          {(control) => (
            <MoneyInput
              {...control}
              data-autofocus
              currency={me.currency}
              value={amount}
              onChange={setAmount}
              className="h-16 text-3xl font-semibold tracking-tight sm:h-16 sm:text-3xl"
            />
          )}
        </FormField>
        <FormField label="Name" error={errors.title}>
          {(control) => <Input {...control} autoComplete="off" maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} />}
        </FormField>
        {kind !== 'salary' && !item && (
          <FormField label="Repeats">
            {(control) => (
              <Select
                {...control}
                options={[{ value: 'monthly', label: 'Every month' }, { value: 'once', label: 'Once' }]}
                value={repeats}
                onChange={(value) => value && setRepeats(value as Repeats)}
              />
            )}
          </FormField>
        )}
        {monthly ? (
          <FormField label={kind === 'salary' ? 'Payday' : 'Day of the month'} error={errors.due_day}>
            {(control) => <Select {...control} options={monthDays} value={dueDay} onChange={setDueDay} />}
          </FormField>
        ) : (
          <FormField label="Date" error={errors.due_on}>
            {(control) => <DatePicker {...control} timeZone={me.time_zone} value={dueOn} onChange={setDueOn} />}
          </FormField>
        )}
        {monthly && !item && (
          <FormField label="Counts from" hint="Days before this are not expected" error={errors.starts_on}>
            {(control) => <DatePicker {...control} timeZone={me.time_zone} value={startsOn} onChange={(day) => day && setStartsOn(day)} />}
          </FormField>
        )}
        <FormField label="Category" error={errors.category_id}>
          {(control) => <Select {...control} options={categories.map(({ id, name }) => ({ value: id, label: name }))} value={category} onChange={setCategory} />}
        </FormField>
        <FormField label="Account" hint={kind === 'bill' ? 'You can pay from another one' : 'Where it usually arrives'} error={errors.account_id}>
          {(control) => (
            <Select
              {...control}
              clearable
              placeholder="Any"
              options={accounts.map(({ id, name, kind: type }) => ({ value: id, label: name, icon: accountIcon[type] }))}
              value={account}
              onChange={setAccount}
            />
          )}
        </FormField>
        {kind === 'income' && (
          <SwitchRow label="This is confirmed" hint="Only confirmed income counts in the plan and in predictions" checked={confirmed} onChange={setConfirmed} />
        )}
        {errors.form && (
          <p role="alert" className="text-danger">
            {errors.form}
          </p>
        )}
      </form>
    </SidePanel>
  );
}
