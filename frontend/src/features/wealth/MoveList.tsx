import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { useMe } from '@/features/identity/queries';
import { useEntries } from '@/features/ledger/entry-context';
import { entryTitle } from '@/features/ledger/kinds';
import { dayOf } from '@/features/ledger/moments';
import { moneyText } from '@/lib/money';
import type { Move } from './api';
import { dayText } from './wealth';

/** Where every amount came from. A row that came from an entry opens it. */
export function MoveList({ moves }: { moves: Move[] }) {
  const zone = useMe().time_zone;
  const { show } = useEntries();
  return (
    <ul className="divide-y divide-line border-b border-line">
      {moves.map((move, index) => {
        const { transaction, amount } = move;
        const Icon = amount > 0 ? ArrowDownToLine : ArrowUpFromLine;
        const row = (
          <>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-muted">
              <Icon aria-hidden size={18} strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{transaction ? entryTitle(transaction) : amount > 0 ? 'Set aside' : 'Released'}</span>
              <span className="block truncate text-[13px] text-muted">
                {dayText(dayOf(move.occurred_at, zone))}, {move.account.name}
              </span>
            </span>
            <span className="font-medium tabular-nums">{moneyText(amount, { signed: true })}</span>
          </>
        );
        const look = 'flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left sm:gap-4 sm:px-6';
        return (
          <li key={`${moves.length - index}`}>
            {transaction ? (
              <button type="button" onClick={() => show(transaction)} className={`${look} transition-colors hover:bg-sunken focus-visible:-outline-offset-2`}>
                {row}
              </button>
            ) : (
              <div className={look}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
