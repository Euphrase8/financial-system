import { useState } from 'react';
import { useAccounts } from '@/features/ledger/queries';
import { toMinor } from '@/lib/money';
import { wealthApi, type Held } from './api';
import { AccountField, AmountField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';

export interface MoveFor {
  target: { kind: 'goals' | 'investments'; id: string; name: string; accounts: Held[] };
  release: boolean;
}

export function MoveForm({ target, release, clientId, ...panel }: PanelProps & MoveFor) {
  const accounts = (useAccounts().data ?? []).filter(({ archived_at }) => !archived_at);
  const [amount, setAmount] = useState('');
  const [typed, setAccount] = useState<string>();
  // The account that holds most of it already, else the one with the most free money.
  const account = typed ?? target.accounts[0]?.account_id ?? accounts.toSorted((a, b) => b.free - a.free)[0]?.id;
  const heldIn = (id: string) => target.accounts.find(({ account_id }) => account_id === id)?.amount ?? 0;
  return (
    <FormPanel
      {...panel}
      title={release ? `Release from ${target.name}` : `Set aside for ${target.name}`}
      submitText={release ? 'Release' : 'Set aside'}
      check={() => ({ amount: toMinor(amount) > 0 ? undefined : 'Type the amount', account_id: account ? undefined : 'Choose an account' })}
      save={() => wealthApi.move(target.kind, target.id, { client_id: clientId, account_id: account ?? '', amount: release ? -toMinor(amount) : toMinor(amount) })}
    >
      {(errors) => (
        <>
          <AmountField
            label="Amount"
            hint={release ? 'It becomes free to spend again' : 'It stays in the account, but is no longer free to spend'}
            error={errors.amount}
            value={amount}
            onChange={setAmount}
          />
          <AccountField
            label={release ? 'Set aside in' : 'Free in'}
            error={errors.account_id}
            value={account}
            onChange={setAccount}
            figure={release ? ({ id }) => heldIn(id) : ({ free }) => free}
          />
        </>
      )}
    </FormPanel>
  );
}
