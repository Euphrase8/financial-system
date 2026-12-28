import { useState } from 'react';
import { useMe } from '@/features/identity/queries';
import { today, type Day } from '@/lib/dates';
import { toMinor } from '@/lib/money';
import { wealthApi, type Investment } from './api';
import { AmountField, DayField } from '@/features/ledger/fields';
import { FormPanel, type PanelProps } from './FormPanel';

export function ValueForm({ investment, ...panel }: PanelProps & { investment: Investment }) {
  const [value, setValue] = useState('');
  const [day, setDay] = useState<Day>(today(useMe().time_zone));
  return (
    <FormPanel
      {...panel}
      title="Add value"
      check={() => ({ value: value ? undefined : 'Type what it is worth' })}
      save={() => wealthApi.value(investment.id, { valued_on: day, value: toMinor(value) })}
    >
      {(errors) => (
        <>
          <AmountField label={`What ${investment.title} is worth`} error={errors.value} value={value} onChange={setValue} />
          <DayField label="On" error={errors.valued_on} past value={day} onChange={(next) => next && setDay(next)} />
        </>
      )}
    </FormPanel>
  );
}
