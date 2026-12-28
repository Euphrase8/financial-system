import { useState } from 'react';
import { FormField } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import type { Day } from '@/lib/dates';
import { wealthApi, type Debt } from './api';
import { DayField, NoteField, TextField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';
import { PaymentFields } from './PaymentFields';
import { usePayment } from './use-payment';

const directions = [
  { value: 'lent', label: 'I lent money' },
  { value: 'borrowed', label: 'I borrowed money' },
];

export function DebtForm({ debt, clientId, ...panel }: PanelProps & { debt?: Debt }) {
  const [direction, setDirection] = useState<Debt['direction']>(debt?.direction ?? 'lent');
  const [person, setPerson] = useState(debt?.person ?? '');
  const [due, setDue] = useState<Day | undefined>(debt?.due_on ?? undefined);
  const [note, setNote] = useState(debt?.note ?? '');
  const payment = usePayment(clientId);
  const save = () => {
    const body = { person: person.trim(), due_on: due ?? ('' as const), note: note.trim() };
    return debt ? wealthApi.changeDebt(debt.id, body) : wealthApi.addDebt({ ...payment.body(), ...body, direction });
  };
  return (
    <FormPanel
      {...panel}
      title={debt ? 'Change debt' : 'New debt'}
      check={() => ({ ...(debt ? {} : payment.check()), person: person.trim() ? undefined : 'Name the person' })}
      save={save}
    >
      {(errors) => (
        <>
          {!debt && (
            <FormField label="What happened" error={errors.direction}>
              {(control) => <Select {...control} options={directions} value={direction} onChange={(next) => next && setDirection(next as Debt['direction'])} />}
            </FormField>
          )}
          <TextField label={direction === 'lent' ? 'Who owes you' : 'Who you owe'} error={errors.person} value={person} onChange={setPerson} />
          {!debt && <PaymentFields payment={payment} errors={errors} accountLabel={direction === 'lent' ? 'Paid from' : 'Arrived in'} fee={direction === 'lent'} before />}
          <DayField label="To be repaid by" error={errors.due_on} value={due} onChange={setDue} />
          <NoteField error={errors.note} value={note} onChange={setNote} />
        </>
      )}
    </FormPanel>
  );
}
