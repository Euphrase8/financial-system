import { ArrowRight, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatusText, type StatusTone } from '@/components/shared/StatusText';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import type { Transaction } from '@/features/ledger/api';
import { useEntries } from '@/features/ledger/entry-context';
import { momentText } from '@/features/ledger/moments';
import { useAccounts, useCategories, useLedgerWrite } from '@/features/ledger/queries';
import { cn } from '@/lib/cn';
import { moneyText } from '@/lib/money';
import { captureApi, type Message } from './api';
import { aloneDraft, draftOf, isRoute, mergeOf } from './messages';

const status: Record<Message['kind'], { label: string; tone: StatusTone }> = {
  new: { label: 'New', tone: 'info' },
  recorded: { label: 'Already recorded', tone: 'success' },
  same: { label: 'Is this the same?', tone: 'warning' },
  transfer: { label: 'One transfer?', tone: 'warning' },
  unclear: { label: 'Not clear', tone: 'warning' },
};

export function MessageRow({ message, setAside }: { message: Message; /** What the income rule will set aside. */ setAside: number }) {
  const zone = useMe().time_zone;
  const { add, correct } = useEntries();
  const accounts = useAccounts().data ?? [];
  const categories = useCategories().data ?? [];
  const ignore = useLedgerWrite(captureApi.ignore);
  const link = useLedgerWrite((entry: Transaction) => captureApi.link(message.id, entry.id));
  const { reading, kind, other, transaction, ready } = message;
  const route = isRoute(message);
  const name = (id: string) => accounts.find((account) => account.id === id)?.name;
  const fail = (error: unknown) => void toast.error(messageFor(error));
  const { label, tone } = ready ? { label: 'Ready', tone: 'success' as const } : route && kind === 'new' ? { label: 'Your own account?', tone: 'warning' as const } : status[kind];
  const facts = [
    reading.occurred_at && momentText(reading.occurred_at, zone),
    !route && name(message.account_id),
    categories.find(({ id }) => id === message.category_id)?.name,
    reading.fee + reading.levy > 0 && `fee ${moneyText(reading.fee + reading.levy)}`,
    setAside > 0 && `sets aside ${moneyText(setAside)}`,
  ].filter(Boolean);
  const open = (text: string, draft = draftOf(message)) => (
    <Button className="h-10 px-3 sm:h-9" onClick={() => add(draft)}>
      {text}
    </Button>
  );
  const same = (text: string) => transaction && (
    <ActionButton className="h-10 px-3 sm:h-9" action={() => link.mutateAsync(transaction)} onError={fail} loadingText="Saving" successText="Done">
      {text}
    </ActionButton>
  );
  const actions: Record<Message['kind'], ReactNode> = {
    new: route && !ready ? <>{open('Yes, transfer')}{open('No', aloneDraft(message))}</> : open('Open'),
    unclear: open('Open'),
    recorded: same('Done'),
    same: <>{same('Same entry')}{open('New entry')}</>,
    transfer: (
      <>
        {transaction && (
          <Button className="h-10 px-3 sm:h-9" onClick={() => correct(transaction, mergeOf(message))}>
            One transfer
          </Button>
        )}
        {open('Separate', aloneDraft(message))}
      </>
    ),
  };

  return (
    <li className="px-4 py-4 sm:px-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {route ? (
            <p className="flex min-w-0 items-center gap-1.5 font-medium">
              <span className="truncate">{name(message.account_id) ?? 'Unknown'}</span>
              <ArrowRight role="img" aria-label="to" size={16} strokeWidth={1.75} className="shrink-0 text-muted" />
              <span className="truncate">{name(message.to_account_id) ?? 'Unknown'}</span>
            </p>
          ) : (
            <p className="truncate font-medium">{reading.other_party || 'Message'}</p>
          )}
          <p className="mt-0.5 text-[13px] text-muted">{facts.join(', ')}</p>
          {!route && kind !== 'unclear' && !message.account_id && <p className="mt-0.5 text-[13px] text-warning">Account not found. Choose it when you open this.</p>}
        </div>
        <div className="shrink-0 text-right">
          {reading.amount > 0 && (
            <p className={cn('font-semibold tabular-nums', reading.direction === 'in' && !route && 'text-success')}>
              {moneyText(route || !reading.direction ? reading.amount : reading.direction === 'in' ? reading.amount : -reading.amount, { signed: !route && Boolean(reading.direction) })}
            </p>
          )}
          <StatusText status={kind} label={label} tone={tone} className="text-[13px]" />
        </div>
      </div>
      {transaction && (
        <p className="mt-2 text-[13px]">
          <span className="text-muted">Recorded: </span>
          {[transaction.payee || transaction.category?.name || transaction.account?.name, moneyText(transaction.amount), momentText(transaction.occurred_at, zone)].join(', ')}
        </p>
      )}
      <p className="mt-2 border-l-2 border-line pl-3 text-[13px] leading-5 break-words whitespace-pre-line text-muted">{message.body}</p>
      {other && <p className="mt-2 border-l-2 border-line pl-3 text-[13px] leading-5 break-words whitespace-pre-line text-muted">{other.body}</p>}
      <div className="mt-3 flex items-center gap-2">
        {actions[kind]}
        <IconButton
          icon={X}
          label="Ignore this message"
          className="ml-auto"
          loading={ignore.isPending}
          onClick={() => ignore.mutate(message.id, { onError: fail })}
        />
      </div>
    </li>
  );
}
