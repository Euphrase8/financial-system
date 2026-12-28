import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select, type Option } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useMe } from '@/features/identity/queries';
import { cn } from '@/lib/cn';
import { formatDay, today } from '@/lib/dates';
import { fromMinor, moneyText } from '@/lib/money';
import type { Account, Category } from './api';
import { beforeOpening, belowZero, recent, transferPreview, usesSetAside, type Draft, type DraftErrors } from './entry';
import { accountIcon } from './kinds';
import { useTransactions } from './queries';

interface EntryFieldsProps {
  draft: Draft;
  errors: DraftErrors;
  accounts: Account[];
  categories: Category[];
  correcting: boolean;
  change: (values: Partial<Draft>) => void;
  /** Shown between the account and the date. */
  children?: ReactNode;
}

/** Amount first. What is rarely needed waits under More. */
export function EntryFields({ draft, errors, accounts, categories, correcting, change, children }: EntryFieldsProps) {
  const me = useMe();
  const transfer = draft.type === 'transfer';
  const opening = draft.type === 'opening';
  const accountOptions: Option[] = accounts.map(({ id, name, kind, balance }) => ({ value: id, label: name, icon: accountIcon[kind], hint: moneyText(balance) }));
  const preview = transferPreview(draft, accounts);
  const openings = useTransactions({ type: 'opening', limit: 100 }).data?.pages[0]?.data ?? [];
  const early = beforeOpening(draft, openings, me.time_zone);
  const short = correcting ? undefined : belowZero(draft, accounts);
  const reserved = correcting ? undefined : usesSetAside(draft, accounts);

  return (
    <div className="grid gap-6">
      {draft.plan && (
        <p className="border-b border-line pb-4 text-[13px] text-muted">
          Settles <span className="font-medium text-ink">{draft.plan.title}</span> for {draft.plan.monthName}
        </p>
      )}
      <FormField label="Amount" error={errors.amount}>
        {(control) => (
          <MoneyInput
            {...control}
            data-autofocus
            currency={me.currency}
            value={draft.amount}
            onChange={(amount) => change({ amount })}
            className="h-16 text-3xl font-semibold tracking-tight sm:h-16 sm:text-3xl"
          />
        )}
      </FormField>
      {!correcting && !draft.plan && <RecentAmounts draft={draft} onPick={(amount) => change({ amount })} />}
      {!transfer && !opening && (
        <FormField label="Category" error={errors.category_id}>
          {(control) => (
            <Select
              {...control}
              options={categories.map(({ id, name }) => ({ value: id, label: name }))}
              value={draft.category}
              onChange={(category) => change({ category })}
            />
          )}
        </FormField>
      )}
      <FormField label={transfer ? 'From' : 'Account'} error={errors.account_id}>
        {(control) => <Select {...control} options={accountOptions} value={draft.account} onChange={(account) => change({ account })} />}
      </FormField>
      {transfer && (
        <FormField label="To" error={errors.to_account_id}>
          {(control) => (
            <Select
              {...control}
              options={accountOptions.filter(({ value }) => value !== draft.account)}
              value={draft.toAccount}
              onChange={(toAccount) => change({ toAccount })}
              emptyTitle="Add a second account first"
            />
          )}
        </FormField>
      )}
      {transfer && <Fee draft={draft} error={errors.fee} change={change} />}
      {children}
      <FormField label="Date" error={errors.occurred_at}>
        {(control) => (
          <DatePicker {...control} value={draft.day} max={today(me.time_zone)} timeZone={me.time_zone} onChange={(day) => day && change({ day })} />
        )}
      </FormField>
      {!opening && <More {...{ draft, errors, change }} />}
      {preview && (
        <p role="status" className="border-t border-line pt-4 font-medium tabular-nums">
          {preview}
        </p>
      )}
      {short && (
        <p role="status" className="text-warning">
          {short.name} goes below zero: {moneyText(short.balance, { currency: me.currency })}
        </p>
      )}
      {reserved && (
        <p role="status" className="text-warning">
          This uses {moneyText(reserved.amount, { currency: me.currency })} that is set aside in {reserved.name}
        </p>
      )}
      {early && (
        <p role="status" className="text-warning">
          {early.name} starts on {formatDay(early.day, 'en-GB', { day: 'numeric', month: 'long' })}. Its opening balance already includes earlier entries, so this one changes the balance of today.
        </p>
      )}
      {errors.form && (
        <p role="alert" className="text-danger">
          {errors.form}
        </p>
      )}
    </div>
  );
}

function RecentAmounts({ draft, onPick }: { draft: Draft; onPick: (amount: string) => void }) {
  const { data } = useTransactions({ type: draft.type, limit: 100 });
  const amounts = recent(data?.pages[0]?.data ?? [], ({ amount }) => amount, 4);
  if (amounts.length === 0 || draft.amount !== '') return null;
  return (
    <ul aria-label="Recent amounts" className="-mt-2 flex animate-fade-in flex-wrap gap-2">
      {amounts.map((amount) => (
        <li key={amount}>
          <button type="button" onClick={() => onPick(fromMinor(amount))} className="h-9 rounded-full bg-accent/8 px-3.5 text-[13px] font-medium text-accent tabular-nums transition-colors hover:bg-accent/14">
            {moneyText(amount)}
          </button>
        </li>
      ))}
    </ul>
  );
}

type PartProps = Pick<EntryFieldsProps, 'draft' | 'change'>;

function Fee({ draft, error, change }: PartProps & { error?: string }) {
  return (
    <FormField label="Fee" error={error}>
      {(control) => <MoneyInput {...control} value={draft.fee} onChange={(fee) => change({ fee })} />}
    </FormField>
  );
}

const inMore = ['fee', 'payee', 'reference', 'to_reference', 'note'] as const;

function More({ draft, errors, change }: PartProps & { errors: DraftErrors }) {
  const id = useId();
  const [wanted, setWanted] = useState(Boolean((draft.type !== 'transfer' && draft.fee) || draft.payee || draft.reference || draft.toReference || draft.note));
  const open = wanted || inMore.some((field) => errors[field]);
  const { data } = useTransactions({ type: draft.type, limit: 100 });
  const payees = recent(data?.pages[0]?.data ?? [], ({ payee }) => payee, 30);
  const transfer = draft.type === 'transfer';
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setWanted(!open)}
        className="-my-1 flex h-10 items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        More
        <ChevronDown aria-hidden size={16} strokeWidth={1.75} className={cn('transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={id} className="mt-3 grid animate-fade-in gap-6">
          {draft.type === 'expense' && <Fee draft={draft} error={errors.fee} change={change} />}
          {!transfer && (
            <FormField label={draft.type === 'income' ? 'From whom' : 'Paid to'} error={errors.payee}>
              {(control) => (
                <>
                  <Input {...control} list={`${id}-payees`} autoComplete="off" maxLength={200} value={draft.payee} onChange={(event) => change({ payee: event.target.value })} />
                  <datalist id={`${id}-payees`}>
                    {payees.map((payee) => (
                      <option key={payee}>{payee}</option>
                    ))}
                  </datalist>
                </>
              )}
            </FormField>
          )}
          <FormField label="Reference" error={errors.reference}>
            {(control) => <Input {...control} autoComplete="off" maxLength={80} value={draft.reference} onChange={(event) => change({ reference: event.target.value })} />}
          </FormField>
          {transfer && (
            <FormField label="Reference where it arrived" error={errors.to_reference}>
              {(control) => <Input {...control} autoComplete="off" maxLength={80} value={draft.toReference} onChange={(event) => change({ toReference: event.target.value })} />}
            </FormField>
          )}
          <FormField label="Note" error={errors.note}>
            {(control) => <Textarea {...control} maxLength={500} value={draft.note} onChange={(event) => change({ note: event.target.value })} />}
          </FormField>
        </div>
      )}
    </div>
  );
}
