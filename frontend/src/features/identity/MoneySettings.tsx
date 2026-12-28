import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { useAction } from '@/components/ui/use-action';
import { messageFor } from '@/features/auth/api';
import { ApiError } from '@/lib/api';
import { fromMinor, toMinor } from '@/lib/money';
import type { Me } from './api';
import { useUpdateMe } from './queries';

export function MoneySettings({ me }: { me: Me }) {
  const update = useUpdateMe();
  const [name, setName] = useState(me.name);
  const [limit, setLimit] = useState(fromMinor(me.daily_limit));
  const [minimum, setMinimum] = useState(fromMinor(me.emergency_minimum));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { state, run } = useAction(
    async () => {
      setErrors({});
      await update.mutateAsync({ name: name.trim(), daily_limit: toMinor(limit), emergency_minimum: toMinor(minimum) });
    },
    {
      onError: (error) => setErrors(error instanceof ApiError && Object.keys(error.fields).length > 0 ? error.fields : { form: messageFor(error) }),
    },
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim() === '') setErrors({ name: 'Enter your name' });
    else void run();
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <FormField label="Name" error={errors.name}>
        {(control) => <Input {...control} autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Daily limit" hint="What you plan to spend on an ordinary day" error={errors.daily_limit}>
        {(control) => <MoneyInput {...control} currency={me.currency} value={limit} onChange={setLimit} />}
      </FormField>
      <FormField label="Emergency minimum" hint="Money you never want to go below" error={errors.emergency_minimum}>
        {(control) => <MoneyInput {...control} currency={me.currency} value={minimum} onChange={setMinimum} />}
      </FormField>
      {errors.form && (
        <p role="alert" className="text-danger">
          {errors.form}
        </p>
      )}
      <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved" className="justify-self-start max-sm:h-12 max-sm:w-full">
        Save
      </Button>
    </form>
  );
}
