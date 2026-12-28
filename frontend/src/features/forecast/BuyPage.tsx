import { useState } from 'react';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { useMe } from '@/features/identity/queries';
import { AmountField, DayField, MoneyField, TextField } from '@/features/ledger/fields';
import { ApiError } from '@/lib/api';
import { monthEnd, today, type Day } from '@/lib/dates';
import { fromMinor, toMinor } from '@/lib/money';
import { AnswerView } from './AnswerView';
import type { Question } from './api';
import { useAnswer, useForecast } from './queries';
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
  const answer = useAnswer(asked);
  const usual = payday ?? monthEnd(now);
  const target = chosen ?? (usual < buyOn ? buyOn : usual);
  const errors = answer.error instanceof ApiError ? { ...answer.error.fields, ...missing } : missing;

  const ask = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = toMinor(price);
    const found = { ...(title.trim() ? {} : { title: 'Name the item' }), ...(amount > 0 ? {} : { amount: 'Type the price' }) };
    setMissing(found);
    if (Object.keys(found).length === 0) setAsked({ title: title.trim(), amount, fee: toMinor(fee), buy_on: buyOn, target_on: target });
  };
  const reopen = (question: Question) => {
    setTitle(question.title);
    setPrice(fromMinor(question.amount));
    setFee(question.fee ? fromMinor(question.fee) : '');
    setBuyOn(now);
    setTarget(undefined);
    setMissing({});
    setAsked({ ...question, buy_on: now, target_on: usual < now ? now : usual });
  };

  return (
    <>
      <header className="border-b border-line px-4 pt-3 pb-4 sm:px-6">
        <Breadcrumb trail={[{ label: 'Plan', to: '/plan' }]} />
        <h1 className="mt-1 text-lg font-semibold">Can I buy this?</h1>
      </header>
      <div className="lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:divide-x lg:divide-line">
        <div>
          <form noValidate onSubmit={ask} className="grid gap-6 px-4 py-6 sm:px-6">
            <TextField label="Item" error={errors.title} value={title} onChange={setTitle} />
            <AmountField label="Price" error={errors.amount} value={price} onChange={setPrice} />
            <div className="grid grid-cols-2 gap-4">
              <DayField label="Buy on" error={errors.buy_on} min={now} value={buyOn} onChange={(day) => day && setBuyOn(day)} />
              <DayField label="What will I have on" error={errors.target_on} min={buyOn} value={target} onChange={setTarget} />
            </div>
            <MoneyField label="Fee" hint="Leave empty when there is none" error={errors.fee} value={fee} onChange={setFee} />
            <Button type="submit" variant="primary" state={answer.isFetching && asked ? 'loading' : 'idle'} loadingText="Checking" className="max-sm:h-12">
              Check
            </Button>
          </form>
        </div>
        <div className="min-w-0 max-lg:border-t max-lg:border-line">
          {asked && !answer.data && answer.isPending && <LoadingState label="Working it out" rows={6} />}
          {asked && !answer.data && answer.error && Object.keys(errors).length === 0 && <ErrorState message={answer.error.message} onRetry={() => void answer.refetch()} />}
          {asked && answer.data && !answer.error && <AnswerView key={`${asked.title}-${asked.amount}-${asked.buy_on}`} answer={answer.data} question={asked} onRecorded={() => setAsked(undefined)} />}
          <SavedList onOpen={reopen} />
        </div>
      </div>
    </>
  );
}
