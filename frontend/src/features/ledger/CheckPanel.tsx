import { useState } from 'react';
import { SuccessCheck } from '@/components/motion/SuccessCheck';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { SidePanel } from '@/components/ui/SidePanel';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { newId } from '@/lib/id';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import { ledgerApi, type Account, type Check } from './api';
import { useEntries } from './entry-context';
import { useLedgerWrite } from './queries';

interface CheckPanelProps {
  account: Account;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Type what the bank or phone shows. A gap is closed with the missing entry, or as unexplained. */
export function CheckPanel({ account, open, onOpenChange }: CheckPanelProps) {
  return (
    <SidePanel open={open} onOpenChange={onOpenChange} title={`Check ${account.name}`}>
      <CheckSteps account={account} close={() => onOpenChange(false)} />
    </SidePanel>
  );
}

function CheckSteps({ account, close }: { account: Account; close: () => void }) {
  const me = useMe();
  const [ids] = useState(() => ({ adjust: newId() }));
  const [clientId, setClientId] = useState(newId);
  const [actual, setActual] = useState('');
  const [result, setResult] = useState<Check>();
  const [error, setError] = useState<string>();
  const check = useLedgerWrite(ledgerApi.check.bind(null, account.id));
  const adjust = useLedgerWrite(() => ledgerApi.adjust(account.id, ids.adjust));
  const { add } = useEntries();

  if (result) {
    const gap = result.difference;
    return (
      <div className="grid animate-next justify-items-center gap-2 pt-6 text-center">
        {gap === 0 ? (
          <>
            <SuccessCheck size={56} />
            <p className="mt-3 text-base font-semibold">It matches</p>
            <p className="text-muted">Your records and {account.name} both say {moneyText(result.actual, { currency: me.currency })}</p>
            <Button variant="primary" className="mt-6" onClick={close}>
              Done
            </Button>
          </>
        ) : (
          <>
            <p className="text-[36px] leading-none font-semibold tracking-tight text-warning tabular-nums">{moneyText(Math.abs(gap))}</p>
            <p className="mt-2 text-base font-semibold">{gap < 0 ? 'left the account without a record' : 'arrived without a record'}</p>
            <p className="text-muted tabular-nums">
              Records say {moneyText(result.balance)}, {account.name} shows {moneyText(result.actual)}
            </p>
            <div className="mt-6 grid w-full max-w-72 gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  close();
                  add({ type: gap < 0 ? 'expense' : 'income', amount: fromMinor(Math.abs(gap)), account: account.id, moment: result.checked_at });
                }}
              >
                Add the missing entry
              </Button>
              <ActionButton
                action={() => adjust.mutateAsync(undefined)}
                onError={(cause) => setError(messageFor(cause))}
                onDone={close}
                holdMs={700}
                loadingText="Saving"
                successText="Saved"
              >
                Save as unexplained
              </ActionButton>
            </div>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (actual === '') return setError('Type the balance');
        check.mutate(
          { client_id: clientId, actual: toMinor(actual) },
          { onSuccess: setResult, onError: (cause) => setError(messageFor(cause)) },
        );
      }}
    >
      <FormField label={`What ${account.name} shows now`} error={error}>
        {(control) => (
          <MoneyInput
            {...control}
            data-autofocus
            currency={me.currency}
            value={actual}
            onChange={(value) => {
              setActual(value);
              setError(undefined);
              // A different amount is a different check.
              setClientId(newId());
            }}
            className="h-16 text-3xl font-semibold tracking-tight sm:h-16 sm:text-3xl"
          />
        )}
      </FormField>
      <Button type="submit" variant="primary" size="lg" loading={check.isPending} loadingText="Comparing">
        Compare
      </Button>
    </form>
  );
}
