import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { SaveBar, UnsavedChanges } from '@/components/forms/UnsavedChanges';
import { ErrorState } from '@/components/shared/States';
import { FormField, Input } from '@/components/ui/FormField';
import { isPhone, PhoneInput } from '@/components/ui/PhoneInput';
import { RadioGroup } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { SwitchRow } from '@/components/ui/Switch';
import { Textarea } from '@/components/ui/Textarea';
import { useAction } from '@/components/ui/use-action';
import { message, type AdminApi, type Organization } from './api';

const supported = (kind: 'currency' | 'timeZone') => Intl.supportedValuesOf(kind);
const currencyNames = new Intl.DisplayNames('en', { type: 'currency' });
const currencies = supported('currency').map((code) => ({ value: code, label: currencyNames.of(code) ?? code, hint: code }));
const zones = supported('timeZone').map((zone) => ({ value: zone, label: zone.replaceAll('_', ' ') }));

export function OrganizationPage({ api }: { api: AdminApi }) {
  const client = useQueryClient();
  const key = ['admin', 'organization'];
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: api.organization });
  if (error) return <ErrorState message={message(error)} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <div role="status" aria-label="Loading organization" className="grid max-w-2xl gap-6">
        {['w-40', 'w-full', 'w-full', 'w-2/3'].map((width, index) => (
          <Skeleton key={index} className={width} />
        ))}
      </div>
    );
  }
  return (
    <OrganizationForm
      saved={data}
      onSave={async (next) => {
        await api.saveOrganization(next);
        client.setQueryData(key, next);
      }}
    />
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-8 gap-y-4 border-b border-line py-7 first:pt-0 md:grid-cols-[160px_minmax(0,1fr)]">
      <h2 className="font-semibold">{title}</h2>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

interface OrganizationFormProps {
  saved: Organization;
  onSave: (organization: Organization) => Promise<void>;
}

function OrganizationForm({ saved, onSave }: OrganizationFormProps) {
  const [draft, setDraft] = useState(saved);
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState<string>();
  const set = (next: Partial<Organization>) => setDraft((now) => ({ ...now, ...next }));
  const changes = (Object.keys(saved) as (keyof Organization)[]).filter((field) => saved[field] !== draft[field]).length;

  const errors = {
    name: draft.name.trim() ? undefined : 'Enter the name',
    email: /^\S+@\S+\.\S+$/.test(draft.email) ? undefined : 'Enter an email such as office@example.com',
    phone: !draft.phone || isPhone(draft.phone) ? undefined : 'Check the number of digits',
  };
  const shown: Partial<typeof errors> = tried ? errors : {};
  const { state, run } = useAction(() => onSave(draft), { onError: (cause) => setFailed(message(cause)) });

  return (
    <form
      noValidate
      className="max-w-3xl"
      onSubmit={(event) => event.preventDefault()}
    >
      <UnsavedChanges when={changes > 0} />
      <Group title="Contact">
        <FormField label="Organization name" error={shown.name}>
          {(control) => <Input {...control} value={draft.name} onChange={(event) => set({ name: event.target.value })} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Email" error={shown.email}>
            {(control) => <Input {...control} type="email" value={draft.email} onChange={(event) => set({ email: event.target.value })} />}
          </FormField>
          <FormField label="Phone" error={shown.phone}>
            {(control) => <PhoneInput {...control} value={draft.phone} onChange={(phone) => set({ phone })} />}
          </FormField>
        </div>
        <FormField label="Address" hint="Printed on invoices and receipts">
          {(control) => (
            <Textarea {...control} maxLength={300} value={draft.address} onChange={(event) => set({ address: event.target.value })} />
          )}
        </FormField>
      </Group>
      <Group title="Region">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Currency">
            {(control) => (
              <Select {...control} options={currencies} value={draft.currency} onChange={(currency) => currency && set({ currency })} />
            )}
          </FormField>
          <FormField label="Time zone">
            {(control) => (
              <Select {...control} options={zones} value={draft.time_zone} onChange={(time_zone) => time_zone && set({ time_zone })} />
            )}
          </FormField>
        </div>
        <RadioGroup
          label="Week starts on"
          look="inline"
          options={[
            { value: 'monday', label: 'Monday' },
            { value: 'sunday', label: 'Sunday' },
          ]}
          value={draft.first_weekday}
          onChange={(first_weekday) => set({ first_weekday })}
        />
      </Group>
      <Group title="Security and email">
        <div className="-mt-3.5">
          <SwitchRow
            label="Require a second step at sign-in"
            hint="Everyone sets it up the next time they sign in."
            checked={draft.require_mfa}
            onChange={(require_mfa) => set({ require_mfa })}
          />
          <SwitchRow
            label="Send a weekly summary"
            checked={draft.weekly_summary}
            onChange={(weekly_summary) => set({ weekly_summary })}
          />
        </div>
      </Group>
      <SaveBar
        changes={changes}
        state={state}
        error={failed}
        onDiscard={() => {
          setDraft(saved);
          setTried(false);
          setFailed(undefined);
        }}
        onSave={() => {
          setTried(true);
          setFailed(undefined);
          if (Object.values(errors).every((error) => !error)) void run();
          else requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
        }}
      />
    </form>
  );
}
