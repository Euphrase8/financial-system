import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TrendChart } from '@/components/charts/TrendChart';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { useLedgerWrite } from '@/features/ledger/queries';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/dates';
import { newId } from '@/lib/id';
import { fromMinor, moneyText } from '@/lib/money';
import { forecastApi, type Answer, type Money, type Question } from './api';
import { dayText, firstSafe, payWith, shortAnyway, verdicts } from './forecast';

const tones = { safe: 'text-success', tight: 'text-warning', not_yet: 'text-danger' };
const compact = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });

interface AnswerViewProps {
  answer: Answer;
  question: Question;
  /** The purchase is being recorded, so this answer is over. */
  onRecorded: () => void;
}

/** Verdict, then figures, then the line. */
export function AnswerView({ answer, question, onRecorded }: AnswerViewProps) {
  const { currency } = useMe();
  const { verdict, target, lowest, max_now, late_bills, late_income, possible_income, buy_on, today } = answer;
  const short = shortAnyway(answer);
  const top = useRef<HTMLDivElement>(null);
  // On a phone the answer is below the form.
  useEffect(() => {
    if (!window.matchMedia('(min-width: 1024px)').matches) top.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, []);
  const figure = (value: number) => <span className={cn(value < 0 && 'text-danger')}>{moneyText(value)}</span>;
  return (
    <div ref={top} className="border-b border-line">
      <section aria-label="Answer" aria-live="polite" className="animate-rise px-4 pt-8 pb-6 sm:px-6">
        {short && <p className="mb-4 font-medium text-warning">{short}</p>}
        <p className={cn('text-2xl font-semibold tracking-tight', tones[verdict])}>{verdicts[verdict].title}</p>
        <p className="mt-1.5 text-muted">{verdicts[verdict].line}</p>
      </section>

      <section aria-label="Figures" className="animate-rise px-4 pb-8 [animation-delay:70ms] sm:px-6">
        <p className="text-[13px] text-muted">Free on {dayText(target.on)}</p>
        <p className={cn('mt-2 text-[36px] leading-none font-semibold tracking-tight tabular-nums', target.with < 0 && 'text-danger')}>
          <span className="mr-2 text-base font-medium text-muted">{currency}</span>
          {moneyText(target.with)}
        </p>
        <p className="mt-3 text-[13px] text-muted tabular-nums">{moneyText(target.without)} without buying</p>
        <dl className="mt-6 grid gap-x-10 border-t border-line sm:grid-cols-2">
          <Fact name={`Lowest, on ${dayText(lowest.on)}`}>{figure(lowest.free)}</Fact>
          <Fact name={buy_on === today ? 'Most you can spend today' : 'Most you can spend that day'}>{moneyText(max_now)}</Fact>
          <Fact name="First safe day">{firstSafe(answer)}</Fact>
          <Fact name="Pay with">{payWith(answer)}</Fact>
        </dl>
        <Actions answer={answer} question={question} onRecorded={onRecorded} />
      </section>

      <section aria-label="Free money by day" className="animate-rise px-4 pb-8 [animation-delay:140ms] sm:px-6">
        <Lines answer={answer} />
      </section>

      <Counted title="Late, counted today" list={late_bills} />
      <Counted title="Late income, not counted until you record it" list={late_income} />
      <Counted title="Possible income, not counted" list={possible_income} />
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-3">
      <dt className="shrink-0 text-muted">{name}</dt>
      <dd className="text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Actions({ answer, question, onRecorded }: AnswerViewProps) {
  const { add } = useEntries();
  const [clientId] = useState(newId);
  const keep = useLedgerWrite(() => forecastApi.save({ ...question, client_id: clientId }));
  const { amount, fee, title, accounts, buy_on, today, verdict } = answer;
  const record = () => {
    onRecorded();
    add({ type: 'expense', amount: fromMinor(amount), fee: fee ? fromMinor(fee) : '', payee: title, account: accounts[0]?.id });
  };
  return (
    <div className="mt-6 flex flex-wrap gap-2 max-sm:*:flex-1">
      {buy_on === today && <Button onClick={record}>Record purchase</Button>}
      {verdict !== 'safe' && (
        <ActionButton
          action={() => keep.mutateAsync(undefined)}
          loadingText="Saving"
          successText="On the list"
          onError={(error) => void toast.error(messageFor(error))}
        >
          Remind me on the first safe day
        </ActionButton>
      )}
    </div>
  );
}

function Lines({ answer: { series, emergency } }: { answer: Answer }) {
  const long = series.length > 360;
  const legend = [
    { name: 'if you buy', color: 'var(--chart-1)', values: series.map((point) => point.with / 100) },
    { name: 'without buying', color: 'var(--chart-quiet)', values: series.map((point) => point.without / 100) },
    ...(emergency > 0 ? [{ name: 'emergency minimum', color: 'var(--chart-3)', values: series.map(() => emergency / 100) }] : []),
  ];
  return (
    <>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
        {legend.map(({ name, color }) => (
          <li key={name} className="flex items-center gap-2 first-letter:uppercase">
            <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: color }} />
            {name}
          </li>
        ))}
      </ul>
      <TrendChart
        label="Free money on each day from today"
        labels={series.map(({ on }, index) => (index === 0 ? 'Today' : formatDay(on, 'en-GB', { day: 'numeric', month: 'short', ...(long ? { year: '2-digit' } : {}) })))}
        series={legend}
        format={(value) => moneyText(Math.round(value * 100))}
        formatAxis={(value) => compact.format(value)}
        height={260}
      />
    </>
  );
}

function Counted({ title, list }: { title: string; list: Money[] }) {
  if (list.length === 0) return null;
  return (
    <section aria-label={title} className="pb-6">
      <h3 className="px-4 pb-2 text-[13px] font-medium text-muted sm:px-6">{title}</h3>
      <ul className="divide-y divide-line border-y border-line">
        {list.map(({ on, title: name, amount }) => (
          <li key={`${name}-${on}`} className="flex min-h-12 items-center justify-between gap-4 px-4 sm:px-6">
            <span className="min-w-0 truncate">
              {name} <span className="text-muted">{dayText(on)}</span>
            </span>
            <span className="font-medium tabular-nums">{moneyText(amount, { signed: true })}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
