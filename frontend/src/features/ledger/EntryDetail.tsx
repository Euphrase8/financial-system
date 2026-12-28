import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { SidePanel } from '@/components/ui/SidePanel';
import { useMe } from '@/features/identity/queries';
import { newId } from '@/lib/id';
import { moneyText } from '@/lib/money';
import { ledgerApi, type Transaction } from './api';
import { Amount } from './Amount';
import { canCorrect } from './entry';
import { useEntries } from './entry-context';
import { entryTitle, typeName } from './kinds';
import { momentText } from './moments';
import { useLedgerWrite } from './queries';

interface EntryDetailProps {
  entry: Transaction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files?: ReactNode;
}

export function EntryDetail({ entry, open, onOpenChange, files }: EntryDetailProps) {
  const me = useMe();
  const { correct } = useEntries();
  const [confirming, setConfirming] = useState(false);
  // One ID for this entry, so confirming twice cancels once.
  const [clientId] = useState(newId);
  const cancel = useLedgerWrite(() => ledgerApi.cancel(entry.id, clientId));
  const reversal = entry.type === 'reversal';
  const rows: [string, ReactNode][] = [
    ['Type', typeName[entry.type]],
    ['Category', entry.category?.name],
    [entry.to_account ? 'From' : 'Account', entry.account?.name],
    ['To', entry.to_account?.name],
    ['Fee', entry.fee > 0 && moneyText(entry.fee, { currency: me.currency })],
    ['Date', momentText(entry.occurred_at, me.time_zone)],
    ['Reference', entry.reference],
    ['Reference where it arrived', entry.to_reference],
    ['Note', entry.note],
    ['Recorded', momentText(entry.created_at, me.time_zone)],
  ];

  return (
    <>
      <SidePanel
        open={open}
        onOpenChange={onOpenChange}
        title={entryTitle(entry)}
        footer={
          !entry.voided_at &&
          !reversal && (
            <>
              <Button variant="danger" onClick={() => setConfirming(true)}>
                Cancel entry
              </Button>
              {canCorrect(entry) && (
                <Button variant="primary" onClick={() => correct(entry)}>
                  Correct
                </Button>
              )}
            </>
          )
        }
      >
        <p className="text-[36px] leading-none font-semibold tracking-tight tabular-nums">
          <Amount entry={entry} currency={me.currency} />
        </p>
        {entry.voided_at && <p className="mt-3 font-medium text-danger">Cancelled {momentText(entry.voided_at, me.time_zone)}</p>}
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {rows
            .filter(([, value]) => value)
            .map(([name, value]) => (
              <div key={name} className="flex justify-between gap-6 py-3">
                <dt className="shrink-0 text-muted">{name}</dt>
                <dd className="min-w-0 text-right break-words whitespace-pre-line">{value}</dd>
              </div>
            ))}
        </dl>
        {files}
      </SidePanel>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Cancel this entry?"
        confirmText="Cancel entry"
        dismissText="Keep it"
        loadingText="Cancelling"
        successText="Cancelled"
        onConfirm={async () => {
          await cancel.mutateAsync(undefined);
          onOpenChange(false);
        }}
      >
        The balance goes back to what it was without {moneyText(entry.amount, { currency: me.currency })}. The entry stays in the history.
      </ConfirmDialog>
    </>
  );
}
