import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Wizard } from '@/components/forms/Wizard';
import { ErrorState, LoadingState } from '@/components/shared/States';
import { BrandMark } from '@/components/shared/BrandMark';
import { ThemeMenu } from '@/components/shared/ThemeMenu';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { useMe, useUpdateMe } from '@/features/identity/queries';
import { newId } from '@/lib/id';
import { fromMinor, moneyText, toMinor } from '@/lib/money';
import { ledgerApi, type Account } from './api';
import { accountIcon, providers, type Provider } from './kinds';
import { useAccounts, useLedgerWrite } from './queries';

/** Shown once, before anything else. */
export function SetupPage() {
  const me = useMe();
  const { data, error, refetch } = useAccounts();
  if (me.setup_completed_at) return <Navigate to="/" replace />;
  return (
    <main className="min-h-dvh bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-16">
        <div className="flex items-center justify-between">
          <BrandMark draw className="size-11" />
          <ThemeMenu />
        </div>
        <h1 className="mt-6 mb-8 text-2xl font-semibold tracking-tight">Where is your money, {me.name.split(' ')[0]}?</h1>
        {data && <Setup existing={data} />}
        {!data && !error && <LoadingState />}
        {!data && error && <ErrorState message={error.message} onRetry={() => void refetch()} />}
      </div>
    </main>
  );
}

function Setup({ existing }: { existing: Account[] }) {
  const me = useMe();
  const navigate = useNavigate();
  const update = useUpdateMe();
  const add = useLedgerWrite(ledgerApi.addAccount);
  // Fixed once, so finishing again after a lost connection creates nothing twice.
  const [before] = useState(existing);
  const [ids] = useState(() => new Map(providers.map(({ id }) => [id, newId()])));
  const [chosen, setChosen] = useState<string[]>([]);
  const [otherName, setOtherName] = useState('');
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState(fromMinor(me.daily_limit));
  const [minimum, setMinimum] = useState(fromMinor(me.emergency_minimum));
  const [problem, setProblem] = useState<string>();

  const free = providers.filter(({ id, name }) => id === 'other' || !before.some((account) => account.name === name));
  const picked = free.filter(({ id }) => chosen.includes(id));
  const nameOf = ({ id, name }: Provider) => (id === 'other' ? otherName.trim() : name);
  const total = picked.reduce((sum, { id }) => sum + toMinor(balances[id] ?? ''), before.reduce((sum, { balance }) => sum + balance, 0));

  const checkAccounts = () => {
    const other = chosen.includes('other');
    const taken = [...before, ...picked.filter(({ id }) => id !== 'other')].some(({ name }) => name.toLowerCase() === otherName.trim().toLowerCase());
    let found: string | undefined;
    if (chosen.length === 0 && before.length === 0) found = 'Choose at least one';
    else if (other && !otherName.trim()) found = 'Name the other account';
    else if (other && taken) found = 'Another account already has this name';
    setProblem(found);
    return !found;
  };
  const finish = async () => {
    for (const provider of picked) {
      await add.mutateAsync({
        client_id: ids.get(provider.id) ?? newId(),
        name: nameOf(provider),
        kind: provider.kind,
        provider: provider.id,
        opening_balance: toMinor(balances[provider.id] ?? ''),
      });
    }
    await update.mutateAsync({ daily_limit: toMinor(limit), emergency_minimum: toMinor(minimum), setup_completed: true });
  };

  const accounts = (
    <fieldset aria-describedby={problem ? 'setup-problem' : undefined}>
      <legend className="sr-only">Accounts you use</legend>
      {before.length > 0 && <p className="mb-4 text-muted">Already added: {before.map(({ name }) => name).join(', ')}</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {free.map(({ id, name, kind }) => {
          const Icon = accountIcon[kind];
          return (
            <label
              key={id}
              className="grid cursor-pointer gap-6 rounded-lg border border-line p-4 text-muted transition-[border-color,box-shadow,color] duration-150 hover:border-control has-checked:border-accent has-checked:text-accent has-checked:shadow-[0_0_0_1px_var(--accent)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={chosen.includes(id)}
                onChange={(event) => {
                  setProblem(undefined);
                  setChosen(event.target.checked ? [...chosen, id] : chosen.filter((one) => one !== id));
                }}
              />
              <Icon aria-hidden size={24} strokeWidth={1.5} />
              <span className="font-medium text-ink">{name}</span>
            </label>
          );
        })}
      </div>
      {chosen.includes('other') && (
        <div className="mt-6 max-w-sm">
          <FormField label="Name of the other account">
            {(control) => <Input {...control} maxLength={60} value={otherName} onChange={(event) => setOtherName(event.target.value)} />}
          </FormField>
        </div>
      )}
      {problem && (
        <p id="setup-problem" role="alert" className="mt-4 text-danger">
          {problem}
        </p>
      )}
    </fieldset>
  );

  return (
    <Wizard
      label="Set up"
      finishText="Start"
      loadingText="Saving"
      successText="Ready"
      onFinish={finish}
      onDone={() => void navigate('/', { replace: true })}
      steps={[
        { id: 'accounts', label: 'Accounts you use', content: accounts, check: checkAccounts },
        {
          id: 'balances',
          label: 'Balance in each, today',
          content: (
            <div className="grid max-w-sm gap-6">
              {picked.map((provider) => (
                <FormField key={provider.id} label={nameOf(provider)}>
                  {(control) => (
                    <MoneyInput
                      {...control}
                      currency={me.currency}
                      placeholder="0"
                      value={balances[provider.id] ?? ''}
                      onChange={(value) => setBalances({ ...balances, [provider.id]: value })}
                    />
                  )}
                </FormField>
              ))}
              <p className="flex justify-between border-t border-line pt-4 font-semibold tabular-nums">
                <span>Total</span>
                {moneyText(total, { currency: me.currency })}
              </p>
            </div>
          ),
        },
        {
          id: 'limits',
          label: 'Your limits',
          content: (
            <div className="grid max-w-sm gap-6">
              <FormField label="Daily limit" hint="What you plan to spend on an ordinary day">
                {(control) => <MoneyInput {...control} currency={me.currency} placeholder="0" value={limit} onChange={setLimit} />}
              </FormField>
              <FormField label="Emergency minimum" hint="Money you never want to go below">
                {(control) => <MoneyInput {...control} currency={me.currency} placeholder="0" value={minimum} onChange={setMinimum} />}
              </FormField>
            </div>
          ),
        },
      ]}
    />
  );
}
