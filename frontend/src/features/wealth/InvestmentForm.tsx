import { useState } from 'react';
import { FormField } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { fromMinor, toMinor } from '@/lib/money';
import { wealthApi, type Investment, type InvestmentKind } from './api';
import { MoneyField, NoteField, TextField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';
import { investmentKinds } from './wealth';

const kinds = Object.entries(investmentKinds).map(([value, { label, icon }]) => ({ value, label, icon }));

export function InvestmentForm({ investment, clientId, ...panel }: PanelProps & { investment?: Investment }) {
  const [title, setTitle] = useState(investment?.title ?? '');
  const [kind, setKind] = useState<InvestmentKind>(investment?.kind ?? 'land');
  const [target, setTarget] = useState(investment?.target ? fromMinor(investment.target) : '');
  const [note, setNote] = useState(investment?.note ?? '');
  const save = () => {
    const body = { title: title.trim(), kind, target: toMinor(target), note: note.trim() };
    return investment ? wealthApi.changeInvestment(investment.id, body) : wealthApi.addInvestment({ ...body, client_id: clientId });
  };
  return (
    <FormPanel {...panel} title={investment ? 'Change investment' : 'New investment'} check={() => ({ title: title.trim() ? undefined : 'Name the investment' })} save={save}>
      {(errors) => (
        <>
          <TextField label="Title" hint="Such as Land in Kigamboni" error={errors.title} value={title} onChange={setTitle} />
          <FormField label="Kind" error={errors.kind}>
            {(control) => <Select {...control} searchable={false} options={kinds} value={kind} onChange={(next) => next && setKind(next as InvestmentKind)} />}
          </FormField>
          <MoneyField label="Full price" hint="Leave empty when there is none" error={errors.target} value={target} onChange={setTarget} />
          <NoteField error={errors.note} value={note} onChange={setNote} max={1000} />
        </>
      )}
    </FormPanel>
  );
}
