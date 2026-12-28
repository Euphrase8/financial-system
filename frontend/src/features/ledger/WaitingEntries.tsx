import { X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusText } from '@/components/shared/StatusText';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { useMe } from '@/features/identity/queries';
import { useKeptAt } from '@/lib/device';
import { moneyText } from '@/lib/money';
import { useEntries } from './entry-context';
import { typeName } from './kinds';
import { momentText } from './moments';
import { useAccounts, useCategories } from './queries';
import { drop, useWaiting, type Waiting } from './waiting';

/** Entries that this device still has to send, above the ones that are recorded. */
export function WaitingEntries() {
  const me = useMe();
  const waiting = useWaiting();
  const { add } = useEntries();
  const accounts = useAccounts().data ?? [];
  const categories = useCategories().data ?? [];
  const [removing, setRemoving] = useState<Waiting>();
  const name = (list: { id: string; name: string }[], id?: string) => list.find((one) => one.id === id)?.name;
  return (
    <>
      {waiting.length > 0 && (
        <section aria-label="Waiting to send">
          <h2 className="flex h-10 items-center border-b border-line bg-sunken px-4 text-[13px] font-medium sm:px-6">Waiting to send</h2>
          <ul className="divide-y divide-line border-b border-line">
            {waiting.map((item) => {
              const { body, reason } = item;
              const transfer = body.type === 'transfer';
              const title = transfer ? `${name(accounts, body.account_id)} to ${name(accounts, body.to_account_id)}` : body.payee || name(categories, body.category_id) || typeName[body.type];
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{title}</p>
                    <p className="text-[13px] text-muted">{[!transfer && name(accounts, body.account_id), momentText(body.occurred_at, me.time_zone)].filter(Boolean).join(', ')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium tabular-nums">
                      {transfer ? moneyText(body.amount) : moneyText(body.type === 'income' ? body.amount : -body.amount - body.fee, { signed: true })}
                    </p>
                    <StatusText status="waiting" label={reason ? 'Not accepted' : 'Waiting to send'} tone={reason ? 'danger' : 'warning'} className="text-[13px]" />
                  </div>
                  {reason && <p className="w-full text-[13px] text-danger">{reason}</p>}
                  <div className="flex w-full items-center gap-2">
                    <Button size="sm" onClick={() => add(item.draft)}>
                      Edit
                    </Button>
                    <IconButton icon={X} label={`Remove ${title}`} className="ml-auto" onClick={() => setRemoving(item)} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <ConfirmDialog
        open={removing !== undefined}
        onOpenChange={(open) => !open && setRemoving(undefined)}
        title="Remove this entry?"
        confirmText="Remove"
        loadingText="Removing"
        successText="Removed"
        onConfirm={async () => {
          if (removing) await drop(me.id, removing.id);
        }}
      >
        It is only on this device and will not be sent.
      </ConfirmDialog>
    </>
  );
}

/** Says on every page when balances are old, and that waiting entries are not in them. */
export function BalanceNote() {
  const zone = useMe().time_zone;
  const kept = useKeptAt('accounts');
  const count = useWaiting().length;
  if (!kept && count === 0) return null;
  return (
    <p role="status" className="flex flex-wrap gap-x-4 border-b border-line bg-sunken px-4 py-2 text-[13px] text-muted sm:px-6">
      {kept && <span>Balances from {momentText(kept, zone)}</span>}
      {count > 0 && (
        <Link to="/activity" className="font-medium text-ink underline underline-offset-4">
          {count === 1 ? '1 entry is not in the balances yet' : `${count} entries are not in the balances yet`}
        </Link>
      )}
    </p>
  );
}
