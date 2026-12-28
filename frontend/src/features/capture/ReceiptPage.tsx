import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { FileDrop } from '@/components/shared/FileDrop';
import { PageHeader } from '@/components/shared/PageHeader';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Progress } from '@/components/ui/Progress';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { ledgerApi, type Transaction } from '@/features/ledger/api';
import { useEntries } from '@/features/ledger/entry-context';
import { entryTitle } from '@/features/ledger/kinds';
import { momentFor, momentText } from '@/features/ledger/moments';
import { addDays, today, type Day } from '@/lib/dates';
import { newId } from '@/lib/id';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import { shrinkPhoto } from '@/lib/shrink';
import { captureApi } from './api';
import { readPhoto } from './read-photo';
import { readReceipt } from './receipt';

interface Facts {
  shop: string;
  day?: Day;
  total: string;
}

/** Payments of that amount within two days, so a receipt does not become a second expense. */
function usePayments(total: number, day?: Day) {
  return useQuery({
    queryKey: ['ledger', 'payments', total, day],
    enabled: total > 0 && day !== undefined,
    queryFn: async ({ signal }) => {
      const query = { from: addDays(day ?? '', -2), to: addDays(day ?? '', 2), limit: 100 };
      const found: Transaction[] = [];
      for (let page = 1; ; page++) {
        const { data, total: count, limit } = await ledgerApi.transactions(query, page, signal);
        found.push(...data.filter((entry) => !entry.voided_at && entry.change < 0 && (entry.amount === total || entry.amount + entry.fee === total)));
        if (page * limit >= count) return found;
      }
    },
  });
}

export function ReceiptPage() {
  const zone = useMe().time_zone;
  const { add, show } = useEntries();
  const [photo, setPhoto] = useState<File>();
  const [address, setAddress] = useState<string>();
  const [part, setPart] = useState<number>();
  const [facts, setFacts] = useState<Facts>({ shop: '', total: '' });
  const [error, setError] = useState<string>();
  const id = useRef(newId());
  const reading = part !== undefined;
  const total = toMinor(facts.total);
  const payments = usePayments(reading ? 0 : total, facts.day);

  useEffect(() => () => (address ? URL.revokeObjectURL(address) : undefined), [address]);

  const clear = () => {
    setPhoto(undefined);
    setAddress(undefined);
    setError(undefined);
    setFacts({ shop: '', total: '' });
    id.current = newId();
  };
  const open = async (file: File) => {
    clear();
    setPart(0);
    try {
      const small = await shrinkPhoto(file);
      setPhoto(small);
      if (!small.type.startsWith('image/')) return;
      setAddress(URL.createObjectURL(small));
      const { shop = '', day, total: sum } = readReceipt(await readPhoto(small, setPart), today(zone));
      setFacts({ shop, day, total: sum ? fromMinor(sum) : '' });
    } catch (cause) {
      setError(cause instanceof Error && cause.message.startsWith('This photo') ? cause.message : 'The text could not be read. Type what the receipt says.');
    } finally {
      setPart(undefined);
    }
  };
  const attach = async (entry: Transaction) => {
    if (!photo) return;
    await captureApi.attach(photo, id.current, { transaction_id: entry.id });
    toast.success('Receipt saved', { action: { label: 'Open', onClick: () => show(entry) } });
    clear();
  };
  const record = () =>
    add(
      { type: 'expense', amount: facts.total, payee: facts.shop.trim(), source: 'receipt', ...(facts.day ? { moment: momentFor(facts.day, zone) } : {}) },
      (entry) => void attach(entry).catch((cause: unknown) => toast.error(`The expense is saved, but not its receipt. ${messageFor(cause)}`)),
    );

  const found = payments.data ?? [];
  return (
    <>
      <PageHeader
        title="Receipt"
        actions={
          photo && !reading && (
            <Button variant="ghost" size="sm" onClick={clear}>
              Change file
            </Button>
          )
        }
      />
      {error && (
        <p role="alert" className="px-4 pt-5 text-danger sm:px-6">
          {error}
        </p>
      )}
      {!photo && !reading && (
        <div className="px-4 py-6 sm:px-6">
          <FileDrop label="Take or choose a photo" hint="JPEG, PNG or PDF. The photo is read on this device." accept=".jpg,.jpeg,.png,.webp,.pdf" onFile={(file) => void open(file)} />
        </div>
      )}
      {(photo || reading) && (
        <div className="grid gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="grid content-start gap-5">
            {reading ? (
              <div className="grid gap-3">
                <p role="status" className="font-medium">
                  Reading the receipt
                </p>
                <Progress label="Reading the receipt" value={part} />
              </div>
            ) : (
              <>
                <FormField label="Total">{(control) => <MoneyInput {...control} value={facts.total} onChange={(value) => setFacts({ ...facts, total: value })} />}</FormField>
                <FormField label="Shop">{(control) => <Input {...control} maxLength={80} value={facts.shop} onChange={(event) => setFacts({ ...facts, shop: event.target.value })} />}</FormField>
                <FormField label="Date">{(control) => <DatePicker {...control} value={facts.day} max={today(zone)} onChange={(day) => setFacts({ ...facts, day })} />}</FormField>
                {found.length > 0 && (
                  <section aria-label="Payments with this amount">
                    <h2 className="font-semibold">Is it one of these?</h2>
                    <ul className="mt-2 divide-y divide-line border-y border-line">
                      {found.map((entry) => (
                        <li key={entry.id} className="flex items-center justify-between gap-4 py-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{entryTitle(entry)}</p>
                            <p className="text-[13px] text-muted">
                              {entry.account?.name}, {momentText(entry.occurred_at, zone)}, {moneyText(entry.amount)}
                            </p>
                          </div>
                          <ActionButton variant="primary" action={() => attach(entry)} onError={(cause) => void toast.error(messageFor(cause))} loadingText="Adding" successText="Added">
                            Add here
                          </ActionButton>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <Button variant={found.length > 0 ? undefined : 'primary'} disabled={payments.isLoading} onClick={record} className="max-sm:h-12 max-sm:w-full sm:justify-self-start">
                  New expense
                </Button>
              </>
            )}
          </div>
          {address && <img src={address} alt="The receipt" className="max-h-[70dvh] w-full rounded-lg border border-line object-contain" />}
        </div>
      )}
    </>
  );
}
