import { Archive, ArchiveRestore, Ellipsis, Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem } from '@/components/ui/Menu';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useLedgerWrite } from '@/features/ledger/queries';

interface RecordHeaderProps {
  title: string;
  archived: boolean;
  onChange: () => void;
  archive: (archived: boolean) => Promise<unknown>;
  children: ReactNode;
}

/** The top of a goal, an investment or a debt. */
export function RecordHeader({ title, archived, onChange, archive, children }: RecordHeaderProps) {
  const write = useLedgerWrite(() => archive(!archived));
  const toggle = () =>
    write.mutate(undefined, {
      onSuccess: () => void toast.success(archived ? 'Restored' : 'Archived'),
      onError: (error) => void toast.error(messageFor(error)),
    });
  return (
    <header className="border-b border-line px-4 pt-3 pb-6 sm:px-6">
      <Breadcrumb trail={[{ label: 'Wealth', to: '/wealth' }]} />
      <div className="mt-1 flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-lg font-semibold">{title}</h1>
        <Menu trigger={<IconButton icon={Ellipsis} label="More actions" loading={write.isPending} />}>
          <MenuItem icon={Pencil} onSelect={onChange}>
            Change
          </MenuItem>
          <MenuItem icon={archived ? ArchiveRestore : Archive} onSelect={toggle}>
            {archived ? 'Restore' : 'Archive'}
          </MenuItem>
        </Menu>
      </div>
      {archived && <p className="text-[13px] text-muted">Archived</p>}
      {children}
    </header>
  );
}

/** Figures below the leading one. Empty ones are left out. */
export function Facts({ facts }: { facts: [string, ReactNode][] }) {
  const shown = facts.filter(([, value]) => value !== null && value !== undefined && value !== false);
  if (shown.length === 0) return null;
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 sm:grid-cols-4">
      {shown.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-[13px] text-muted">{name}</dt>
          <dd className="mt-1 font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
