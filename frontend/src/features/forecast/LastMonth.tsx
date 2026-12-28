import { formatDay } from '@/lib/dates';
import { moneyText } from '@/lib/money';
import { useForecast } from './queries';

/** The first prediction of last month against what was really free when it ended. */
export function LastMonth() {
  const last = useForecast().data?.last_month;
  if (!last) return null;
  const difference = last.actual - last.predicted;
  const facts: [string, string][] = [
    ['Predicted', moneyText(last.predicted)],
    ['Happened', moneyText(last.actual)],
    ['Difference', moneyText(difference, { signed: true })],
  ];
  return (
    <section aria-label="Prediction for last month" className="border-t border-line px-4 py-6 sm:px-6">
      <h2 className="font-semibold">Free at the end of {formatDay(`${last.month}-01`, 'en-GB', { month: 'long' })}</h2>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0">
            <dt className="text-[13px] text-muted">{name}</dt>
            <dd className="mt-1 font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
