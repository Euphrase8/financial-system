import { useState } from 'react';
import type { Day } from '@/lib/dates';
import { fromMinor, toMinor } from '@/lib/money';
import { wealthApi, type Goal } from './api';
import { DayField, MoneyField, TextField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';

export function GoalForm({ goal, clientId, ...panel }: PanelProps & { goal?: Goal }) {
  const [name, setName] = useState(goal?.name ?? '');
  const [target, setTarget] = useState(goal?.target ? fromMinor(goal.target) : '');
  const [day, setDay] = useState<Day | undefined>(goal?.target_on ?? undefined);
  const save = () => {
    const body = { name: name.trim(), target: toMinor(target), target_on: day ?? ('' as const) };
    return goal ? wealthApi.changeGoal(goal.id, body) : wealthApi.addGoal({ ...body, client_id: clientId });
  };
  return (
    <FormPanel {...panel} title={goal ? 'Change goal' : 'New akiba goal'} check={() => ({ name: name.trim() ? undefined : 'Name the goal' })} save={save}>
      {(errors) => (
        <>
          <TextField label="Name" error={errors.name} value={name} onChange={setName} />
          <MoneyField label="Target" hint="Leave empty when there is none" error={errors.target} value={target} onChange={setTarget} />
          <DayField label="Wanted by" error={errors.target_on} value={day} onChange={setDay} />
        </>
      )}
    </FormPanel>
  );
}
