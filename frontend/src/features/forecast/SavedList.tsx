import { X } from 'lucide-react';
import { StatusText } from '@/components/shared/StatusText';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useLedgerWrite } from '@/features/ledger/queries';
import { moneyText } from '@/lib/money';
import { forecastApi, type Question } from './api';
import { reminder } from './forecast';
import { useSaved } from './queries';

/** Questions that the person kept, each with the answer as it looks today. */
export function SavedList({ onOpen }: { onOpen: (question: Question) => void }) {
  const { data } = useSaved();
  const remove = useLedgerWrite((id: string) => forecastApi.remove(id));
  if (!data || data.length === 0) return null;
  return (
    <section aria-label="Waiting for a safe day" className="py-6">
      <h2 className="px-4 pb-3 font-semibold sm:px-6">Waiting for a safe day</h2>
      <ul className="divide-y divide-line border-y border-line">
        {data.map((question) => {
          const { label, tone } = reminder(question);
          const { title, amount, fee, buy_on, target_on } = question;
          return (
            <li key={question.id} className="flex items-center gap-1 pr-2 sm:pr-4">
              <button
                type="button"
                onClick={() => onOpen({ title, amount, fee, buy_on, target_on })}
                className="flex min-h-16 min-w-0 flex-1 items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors hover:bg-sunken focus-visible:-outline-offset-2 sm:px-6"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{title}</span>
                  <StatusText status={question.verdict_today} label={label} tone={tone} className="text-[13px]" />
                </span>
                <span className="font-medium tabular-nums">{moneyText(amount + fee)}</span>
              </button>
              <IconButton
                icon={X}
                label={`Remove ${title}`}
                loading={remove.isPending && remove.variables === question.id}
                onClick={() => remove.mutate(question.id, { onError: (error) => void toast.error(messageFor(error)) })}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
