import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ellipsis, Mail, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { StatusText } from '@/components/shared/StatusText';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { SearchBar } from '@/components/ui/SearchBar';
import { Select, type Option } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import type { Formatters } from '@/lib/format';
import { message, type AdminApi, type Member } from './api';

interface MembersPageProps {
  api: AdminApi;
  format: Formatters;
  /** Nobody changes their own access. The server refuses it too. */
  myId?: string;
}

export function MembersPage({ api, format, myId }: MembersPageProps) {
  const client = useQueryClient();
  const members = useQuery({ queryKey: ['admin', 'members'], queryFn: api.members });
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: api.roles });
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [inviting, setInviting] = useState(false);
  const [leaving, setLeaving] = useState<Member>();
  const [confirming, setConfirming] = useState(false);

  const options = roles.data?.map(({ id, name }) => ({ value: id, label: name })) ?? [];
  const refresh = () => client.invalidateQueries({ queryKey: ['admin'] });

  const update = async (member: Member, change: Partial<Member>, done: string) => {
    setBusy((all) => new Set(all).add(member.id));
    try {
      await api.updateMember(member.id, change);
      await refresh();
      toast.success(done);
    } catch (cause) {
      toast.error(`${member.name} was not changed`, { description: message(cause) });
    } finally {
      setBusy((all) => new Set([...all].filter((id) => id !== member.id)));
    }
  };

  const columns: Column<Member>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (row) => (
        <span className="flex items-center gap-3 py-2">
          <Avatar name={row.name} />
          <span className="min-w-0 max-sm:max-w-36">
            <span className="block font-medium">{row.name}</span>
            <span className="block truncate text-xs text-muted">{row.email}</span>
          </span>
        </span>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      priority: 2,
      cell: (row) => (
        <Select
          aria-label={`Role of ${row.name}`}
          className="w-40"
          options={options}
          value={row.role_id}
          disabled={row.id === myId || busy.has(row.id) || row.status === 'inactive'}
          onChange={(role_id) => role_id && role_id !== row.role_id && void update(row, { role_id }, `${row.name} has a new role`)}
        />
      ),
    },
    { id: 'status', header: 'Status', cell: (row) => <StatusText status={row.status} tone={row.status === 'invited' ? 'warning' : undefined} /> },
    {
      id: 'last_active_at',
      header: 'Last active',
      priority: 3,
      cell: (row) =>
        row.last_active_at ? (
          <time dateTime={row.last_active_at} title={format.dateTime(row.last_active_at)}>
            {format.ago(row.last_active_at)}
          </time>
        ) : (
          <span className="text-muted">Never</span>
        ),
    },
  ];

  const needle = q.trim().toLowerCase();
  const rows = members.data?.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(needle));

  return (
    <div className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6">
      <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 sm:px-6">
        <SearchBar label="Search users" value={q} onSearch={setQ} />
        <Button variant="primary" icon={UserPlus} iconMotion="grow" onClick={() => setInviting(true)}>
          Invite
        </Button>
      </div>
      <DataTable
        label="users"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        busyRows={busy}
        error={members.error ? message(members.error) : undefined}
        onRetry={() => void members.refetch()}
        emptyTitle="No matching users"
        emptyAction={<Button onClick={() => setQ('')}>Clear search</Button>}
        rowActions={(row) =>
          row.id === myId ? (
            <span className="pr-2 text-xs text-muted">You</span>
          ) : (
            <Menu trigger={<IconButton icon={Ellipsis} label={`Actions for ${row.name}`} disabled={busy.has(row.id)} />}>
              {row.status === 'invited' && (
                <MenuItem icon={Mail} motion="forward" onSelect={() => void update(row, { status: 'invited' }, `Invitation sent to ${row.email}`)}>
                  Send again
                </MenuItem>
              )}
              {row.status === 'inactive' ? (
                <MenuItem icon={UserCheck} motion="grow" onSelect={() => void update(row, { status: 'active' }, `${row.name} can sign in again`)}>
                  Give access back
                </MenuItem>
              ) : (
                <MenuItem
                  icon={UserMinus}
                  motion="tilt"
                  danger
                  onSelect={() => {
                    setLeaving(row);
                    setConfirming(true);
                  }}
                >
                  Remove access
                </MenuItem>
              )}
            </Menu>
          )
        }
      />

      <Dialog open={inviting} onOpenChange={setInviting} title="Invite users">
        <InviteForm
          options={options}
          onInvite={async (emails, role) => {
            await api.invite(emails, role);
            await refresh();
          }}
          onClose={() => setInviting(false)}
        />
      </Dialog>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Remove access for ${leaving?.name ?? ''}?`}
        confirmText="Remove access"
        loadingText="Removing"
        successText="Removed"
        onConfirm={async () => {
          if (!leaving) return;
          await api.updateMember(leaving.id, { status: 'inactive' });
          await refresh();
        }}
      >
        They are signed out everywhere at once. Their records and history stay.
      </ConfirmDialog>
    </div>
  );
}

const address = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Splits a pasted list by lines, commas, semicolons or spaces. */
export function readEmails(text: string): { good: string[]; bad: string[] } {
  const all = [...new Set(text.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  return { good: all.filter((one) => address.test(one)), bad: all.filter((one) => !address.test(one)) };
}

interface InviteFormProps {
  options: Option[];
  onInvite: (emails: string[], role: string) => Promise<unknown>;
  onClose: () => void;
}

function InviteForm({ options, onInvite, onClose }: InviteFormProps) {
  const [text, setText] = useState('');
  const [role, setRole] = useState<string>();
  const [tried, setTried] = useState(false);
  const [failed, setFailed] = useState<string>();
  const { good, bad } = readEmails(text);
  const { state, run } = useAction(() => onInvite(good, role ?? ''), {
    holdMs: 800,
    onDone: onClose,
    onError: (cause) => setFailed(message(cause)),
  });

  const emailError = !tried
    ? undefined
    : bad.length
      ? `Check ${bad.slice(0, 3).join(', ')}`
      : good.length === 0
        ? 'Enter at least one email'
        : undefined;

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        setFailed(undefined);
        if (good.length && !bad.length && role) void run();
      }}
    >
      <FormField label="Email addresses" hint="One or many, separated by commas or lines" error={emailError}>
        {(control) => (
          <Textarea {...control} inputMode="email" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />
        )}
      </FormField>
      <FormField label="Role" error={tried && !role ? 'Choose a role' : undefined}>
        {(control) => <Select {...control} placeholder="Choose a role" options={options} value={role} onChange={setRole} />}
      </FormField>
      {failed && (
        <p role="alert" className="text-danger">
          {failed}
        </p>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" state={state} loadingText="Sending" successText="Sent">
          {good.length > 1 ? `Send ${good.length} invitations` : 'Send invitation'}
        </Button>
      </div>
    </form>
  );
}
