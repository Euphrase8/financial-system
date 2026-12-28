import { useState } from 'react';
import { fromMinor, moneyText } from '@/lib/money';
import { wealthApi, type Debt, type Investment, type PaymentBody } from './api';
import { NoteField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';
import { PaymentFields } from './PaymentFields';
import { usePayment } from './use-payment';

export type PaymentFor = { kind: 'pay' | 'back'; investment: Investment } | { kind: 'repay'; debt: Debt };

interface Setup {
  title: string;
  accountLabel: string;
  amountHint?: string;
  amount?: string;
  fee: boolean;
  send: (body: PaymentBody) => Promise<unknown>;
}

function setupFor(about: PaymentFor): Setup {
  if (about.kind === 'repay') {
    const { id, direction, person, outstanding } = about.debt;
    const mine = direction === 'borrowed';
    return {
      title: mine ? `Repay ${person}` : `${person} repaid`,
      accountLabel: mine ? 'Paid from' : 'Arrived in',
      amountHint: `${moneyText(outstanding)} is left`,
      amount: fromMinor(outstanding),
      fee: mine,
      send: (body) => wealthApi.repay(id, body),
    };
  }
  const { id, title, set_aside } = about.investment;
  if (about.kind === 'back') return { title: `Money back from ${title}`, accountLabel: 'Arrived in', fee: false, send: (body) => wealthApi.moneyBack(id, body) };
  return {
    title: `Pay ${title}`,
    accountLabel: 'Paid from',
    amountHint: set_aside > 0 ? `${moneyText(set_aside)} is set aside and is used first` : undefined,
    fee: true,
    send: (body) => wealthApi.pay(id, body),
  };
}

export function PaymentForm({ about, clientId, ...panel }: PanelProps & { about: PaymentFor }) {
  const setup = setupFor(about);
  const payment = usePayment(clientId, { amount: setup.amount, account: about.kind === 'pay' ? about.investment.accounts[0]?.account_id : undefined });
  const [note, setNote] = useState('');
  return (
    <FormPanel {...panel} title={setup.title} check={payment.check} save={() => setup.send(payment.body(note.trim()))}>
      {(errors) => (
        <>
          <PaymentFields payment={payment} errors={errors} accountLabel={setup.accountLabel} amountHint={setup.amountHint} fee={setup.fee} before={about.kind === 'pay'} />
          <NoteField error={errors.note} value={note} onChange={setNote} />
        </>
      )}
    </FormPanel>
  );
}
