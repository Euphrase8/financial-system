import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { useMe } from '@/features/identity/queries';
import { ApiError } from '@/lib/api';
import { newId } from '@/lib/id';
import { toMinor } from '@/lib/money';
import { ledgerApi, type Account, type AccountKind } from './api';
import { accountIcon, accountKind, providers } from './kinds';
import { useLedgerWrite } from './queries';

interface AccountFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Given, its name is changed. Missing, a new account is made. */
  account?: Account;
}

export function AccountForm({ open, onOpenChange, account }: AccountFormProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={account ? 'Rename account' : 'New account'}>
      <Fields account={account} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Fields({ account, onDone }: { account?: Account; onDone: () => void }) {
  const me = useMe();
  const [clientId] = useState(newId);
  const [name, setName] = useState(account?.name ?? '');
  const [provider, setProvider] = useState('other');
  const [kind, setKind] = useState<AccountKind>('bank');
  const [balance, setBalance] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const write = useLedgerWrite(() =>
    account
      ? ledgerApi.changeAccount(account.id, { name: name.trim() })
      : ledgerApi.addAccount({ client_id: clientId, name: name.trim(), kind, provider, opening_balance: toMinor(balance) }),
  );
  const { state, run } = useAction(() => write.mutateAsync(undefined), {
    holdMs: 700,
    onDone,
    onError: (error) => setErrors(error instanceof ApiError && Object.keys(error.fields).length > 0 ? error.fields : { form: messageFor(error) }),
  });

  const pick = (id?: string) => {
    const chosen = providers.find((one) => one.id === id);
    if (!chosen) return;
    // A name the person typed stays.
    if (name === '' || providers.some((one) => one.name === name)) setName(chosen.id === 'other' ? '' : chosen.name);
    setProvider(chosen.id);
    setKind(chosen.kind);
  };

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() === '') return setErrors({ name: 'Name the account' });
        setErrors({});
        void run();
      }}
    >
      {!account && (
        <FormField label="Provider">
          {(control) => (
            <Select
              {...control}
              searchable={false}
              options={providers.map(({ id, name: label, kind: type }) => ({ value: id, label, icon: accountIcon[type] }))}
              value={provider}
              onChange={pick}
            />
          )}
        </FormField>
      )}
      <FormField label="Name" error={errors.name}>
        {(control) => <Input {...control} autoComplete="off" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      {!account && provider === 'other' && (
        <FormField label="Kind">
          {(control) => (
            <Select
              {...control}
              options={(['mobile', 'bank', 'cash'] as const).map((value) => ({ value, label: accountKind[value], icon: accountIcon[value] }))}
              value={kind}
              onChange={(next) => next && setKind(next as AccountKind)}
            />
          )}
        </FormField>
      )}
      {!account && (
        <FormField label="Balance today" error={errors.opening_balance}>
          {(control) => <MoneyInput {...control} currency={me.currency} value={balance} onChange={setBalance} />}
        </FormField>
      )}
      {errors.form && (
        <p role="alert" className="text-danger">
          {errors.form}
        </p>
      )}
      <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved" className="justify-self-end">
        Save
      </Button>
    </form>
  );
}
