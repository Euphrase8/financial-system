import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus } from 'lucide-react';
import { useState } from 'react';
import { SaveBar, UnsavedChanges } from '@/components/forms/UnsavedChanges';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormField, Input } from '@/components/ui/FormField';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAction } from '@/components/ui/use-action';
import { cn } from '@/lib/cn';
import { message, type AdminApi, type Grant, type Resource, type Role, type Scope } from './api';

const scopes: { value: Scope; label: string }[] = [
  { value: 'all', label: 'Everything' },
  { value: 'branch', label: 'Own branch' },
  { value: 'own', label: 'Own records' },
];
const none: Grant = { actions: [], scope: 'own' };
const title = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const same = (a: Grant = none, b: Grant = none) =>
  [...a.actions].sort().join() === [...b.actions].sort().join() && (a.actions.length === 0 || a.scope === b.scope);

/** Roles on the left, what the open role may do on the right. */
export function RolesPage({ api }: { api: AdminApi }) {
  const client = useQueryClient();
  const resources = useQuery({ queryKey: ['admin', 'resources'], queryFn: api.resources });
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: api.roles });
  const [openId, setOpenId] = useState<string>();
  const [draft, setDraft] = useState<Role>();

  const failed = resources.error ?? roles.error;
  if (failed) {
    return <ErrorState message={message(failed)} onRetry={() => void client.refetchQueries({ queryKey: ['admin'] })} />;
  }
  if (!roles.data || !resources.data) return <Loading />;

  const saved = roles.data.find(({ id }) => id === openId) ?? roles.data[0];
  const role = draft ?? saved;
  if (!role) return <EmptyState title="No roles yet" />;

  const changes = draft
    ? resources.data.filter(({ id }) => !same(draft.grants[id], saved?.grants[id])).length +
      Number(draft.name !== saved?.name || !draft.id)
    : 0;
  const open = (id: string) => {
    setDraft(undefined);
    setOpenId(id);
  };
  const copy = (from?: Role) =>
    setDraft({ id: '', name: from ? `${from.name} copy` : '', members: 0, system: false, grants: from?.grants ?? {} });

  return (
    <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
      <UnsavedChanges when={changes > 0} />
      <div>
        <ul aria-label="Roles" className="gap-1 max-lg:scroll-x max-lg:mb-5 max-lg:flex lg:grid">
          {roles.data.map((one) => (
            <li key={one.id} className="shrink-0">
              <button
                type="button"
                aria-current={role.id === one.id ? 'true' : undefined}
                // Finish or discard first, so no change is lost without a word.
                disabled={changes > 0 && role.id !== one.id}
                onClick={() => open(one.id)}
                className="flex h-11 w-full items-center justify-between gap-4 rounded-md px-3 text-left text-muted transition-colors hover:text-ink disabled:opacity-50 aria-[current=true]:bg-sunken aria-[current=true]:font-medium aria-[current=true]:text-ink sm:h-9"
              >
                {one.name}
                <span className="text-xs font-normal text-muted tabular-nums">{one.members}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="ghost" icon={Plus} iconMotion="turn" disabled={changes > 0} onClick={() => copy()} className="lg:mt-2 max-lg:mb-4">
          Add role
        </Button>
      </div>

      <RoleEditor
        key={role.id || 'new'}
        api={api}
        role={role}
        resources={resources.data}
        changes={changes}
        onChange={setDraft}
        onCopy={() => copy(role)}
        onDiscard={() => setDraft(undefined)}
        onSaved={async (id) => {
          await client.invalidateQueries({ queryKey: ['admin', 'roles'] });
          open(id);
        }}
      />
    </div>
  );
}

interface RoleEditorProps {
  api: AdminApi;
  role: Role;
  resources: Resource[];
  changes: number;
  onChange: (role: Role) => void;
  onCopy: () => void;
  onDiscard: () => void;
  onSaved: (id: string) => Promise<void>;
}

function RoleEditor({ api, role, resources, changes, onChange, onCopy, onDiscard, onSaved }: RoleEditorProps) {
  const [error, setError] = useState<string>();
  const [nameError, setNameError] = useState<string>();
  const { state, run } = useAction(
    async () => {
      const { id } = await api.saveRole(role);
      await onSaved(id);
    },
    { onError: (cause) => setError(message(cause)) },
  );
  const modules = [...new Set(resources.map(({ module }) => module))];
  const grant = (id: string) => role.grants[id] ?? none;
  const set = (id: string, next: Partial<Grant>) =>
    onChange({ ...role, grants: { ...role.grants, [id]: { ...grant(id), ...next } } });

  /** Every other action needs to see the record first. */
  const toggle = ({ id }: Resource, action: string) => {
    const { actions } = grant(id);
    if (action === 'view') return set(id, { actions: actions.includes('view') ? [] : ['view'] });
    set(id, {
      actions: actions.includes(action)
        ? actions.filter((one) => one !== action)
        : [...new Set(['view', ...actions, action])],
    });
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {role.system ? (
          <div>
            <h2 className="text-base font-semibold">{role.name}</h2>
            <p className="text-[13px] text-muted">Built in. Copy it to make changes.</p>
          </div>
        ) : (
          <div className="w-full sm:max-w-72">
            <FormField label="Role name" error={nameError}>
              {(control) => (
                <Input
                  {...control}
                  value={role.name}
                  maxLength={60}
                  onChange={(event) => {
                    setNameError(undefined);
                    onChange({ ...role, name: event.target.value });
                  }}
                />
              )}
            </FormField>
          </div>
        )}
        {role.id && (
          <Button icon={Copy} iconMotion="grow" disabled={changes > 0} onClick={onCopy}>
            Copy role
          </Button>
        )}
      </div>

      {modules.map((module) => (
        <section key={module} className="mt-8">
          <h3 className="border-b border-line pb-2 font-semibold">{module}</h3>
          {resources
            .filter((resource) => resource.module === module)
            .map((resource) => {
              const { actions, scope } = grant(resource.id);
              return (
                <fieldset
                  key={resource.id}
                  disabled={role.system}
                  className="grid gap-x-4 border-b border-line py-3 sm:min-h-14 sm:grid-cols-[130px_minmax(0,1fr)_140px] sm:items-center sm:py-2"
                >
                  <legend className="sr-only">{resource.label}</legend>
                  <span aria-hidden className="font-medium">
                    {resource.label}
                  </span>
                  <div className="flex flex-wrap gap-x-5">
                    {resource.actions.map((action) => (
                      <label key={action} className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] sm:min-h-8">
                        <Checkbox
                          checked={actions.includes(action)}
                          disabled={role.system}
                          onChange={() => toggle(resource, action)}
                        />
                        {title(action)}
                      </label>
                    ))}
                  </div>
                  <Select
                    aria-label={`Records for ${resource.label}`}
                    disabled={role.system || actions.length === 0}
                    options={scopes}
                    value={actions.length ? scope : undefined}
                    placeholder="No access"
                    onChange={(value) => set(resource.id, { scope: value as Scope })}
                    className={cn('max-sm:mt-1', actions.length === 0 && 'max-sm:hidden')}
                  />
                </fieldset>
              );
            })}
        </section>
      ))}

      <SaveBar
        changes={changes}
        state={state}
        error={error}
        onDiscard={() => {
          setError(undefined);
          onDiscard();
        }}
        onSave={() => {
          setError(undefined);
          if (role.name.trim()) void run();
          else setNameError('Enter a name');
        }}
      />
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading roles" className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
      <div className="grid content-start gap-5 max-lg:mb-8">
        {['w-28', 'w-20', 'w-24', 'w-16'].map((width) => (
          <Skeleton key={width} className={width} />
        ))}
      </div>
      <div className="grid gap-6">
        {['w-56', 'w-full', 'w-11/12', 'w-10/12', 'w-9/12'].map((width) => (
          <Skeleton key={width} className={width} />
        ))}
      </div>
    </div>
  );
}
