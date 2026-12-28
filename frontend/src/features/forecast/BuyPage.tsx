import { useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { useParts } from '@/components/shared/PageParts';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { useMe } from '@/features/identity/queries';
import { AmountField, DayField, MoneyField, TextField } from '@/features/ledger/fields';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { monthEnd, today, type Day } from '@/lib/dates';
import { fromMinor, toMinor } from '@/lib/money';
import { AnswerView } from './AnswerView';
import type { Question } from './api';
import { useAnswer, useForecast, useSaved } from './queries';
import { SavedList } from './SavedList';

/** Type an item, a price and a date. Nothing is saved until the person asks for it. */
export function BuyPage() {
  const now = today(useMe().time_zone);
  const payday = useForecast().data?.next_income?.on;
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('');
  const [buyOn, setBuyOn] = useState<Day>(now);
  const [chosen, setTarget] = useState<Day>();
  const [missing, setMissing] = useState<Record<string, string>>({});
  const [asked, setAsked] = useState<Question>();
  const [editing, setEditing] = useState(false);
  const answer = useAnswer(asked);
  const { bar, only, open } = useParts([{ value: 'ask', label: 'Ask' }, { value: 'saved', label: 'Saved' }], 'ask');
  const hasSaved = (useSaved().data?.length ?? 0) > 0;
  const usual = payday ?? monthEnd(now);
  const target = chosen ?? (usual < buyOn ? buyOn : usual);
  const errors = answer.error instanceof ApiError ? { ...answer.error.fields, ...missing } : missing;

  // On a phone the answer takes the place of the form.
  const answered = asked !== undefined && !editing && Object.keys(errors).length === 0;
  const part = (id: 'ask' | 'saved') => (hasSaved ? only(id) : '');

  const ask = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = toMinor(price);
    const found = { ...(title.trim() ? {} : { title: 'Name the item' }), ...(amount > 0 ? {} : { amount: 'Type the price' }) };
    setMissing(found);
    if (Object.keys(found).length > 0) return;
    setEditing(false);
    setAsked({ title: title.trim(), amount, fee: toMinor(fee), buy_on: buyOn, target_on: target });
  };
  const reopen = (question: Question) => {
    setTitle(question.title);
    setPrice(fromMinor(question.amount));
    setFee(question.fee ? fromMinor(question.fee) : '');
    setBuyOn(now);
    setTarget(undefined);
    setMissing({});
    setEditing(false);
    open('ask');
    setAsked({ ...question, buy_on: now, target_on: usual < now ? now : usual });
  };

  return (
    <>
      <PageHeader title="Can I buy this?" trail={[{ label: 'Plan', to: '/plan' }]} actions={answered && <Button className={cn('lg:hidden', part('ask'))} onClick={() => setEditing(true)}>Change</Button>} />
      {hasSaved && bar}
      <div className="lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:divide-x lg:divide-line">
        <div className={cn(answered && 'max-lg:hidden', part('ask'))}>
          <form noValidate onSubmit={ask} className="grid gap-6 px-4 py-6 sm:px-6">
            <TextField label="Item" error={errors.title} value={title} onChange={setTitle} />
            <AmountField label="Price" error={errors.amount} value={price} onChange={setPrice} />
            <div className="grid gap-6 sm:grid-cols-2 sm:gap-4 lg:grid-cols-1 lg:gap-6">
              <DayField label="Buy on" error={errors.buy_on} min={now} value={buyOn} onChange={(day) => day && setBuyOn(day)} />
              <DayField label="What will I have on" error={errors.target_on} min={buyOn} value={target} onChange={setTarget} />
            </div>
            <MoneyField label="Fee" hint="Leave empty when there is none" error={errors.fee} value={fee} onChange={setFee} />
            <Button type="submit" variant="primary" state={answer.isFetching && asked ? 'loading' : 'idle'} loadingText="Checking" className="max-sm:h-12">
              Check
            </Button>
          </form>
        </div>
        <div className="min-w-0">
          <div className={cn(editing && 'max-lg:hidden', part('ask'))}>
            {asked && !answer.data && answer.isPending && <LoadingState label="Working it out" rows={6} />}
            {asked && !answer.data && answer.error && Object.keys(errors).length === 0 && <ErrorState message={answer.error.message} onRetry={() => void answer.refetch()} />}
            {asked && answer.data && !answer.error && <AnswerView key={`${asked.title}-${asked.amount}-${asked.buy_on}`} answer={answer.data} question={asked} onRecorded={() => setAsked(undefined)} />}
          </div>
          <div className={part('saved')}>
            <SavedList onOpen={reopen} />
          </div>
        </div>
      </div>
    </>
  );
}
