import { ActionButton } from '@/components/ui/ActionButton';
import { toast } from '@/components/ui/toast';
import { messageFor } from '@/features/auth/api';
import { useLedgerWrite } from '@/features/ledger/queries';
import { moneyText } from '@/lib/money';
import { planningApi } from './api';
import { usePlanItems } from './queries';

export function ArchivedItems() {
  const archived = usePlanItems().data?.filter(({ archived_at }) => archived_at) ?? [];
  const restore = useLedgerWrite((id: string) => planningApi.change(id, { archived: false }));
  if (archived.length === 0) return null;
  return (
    <section aria-label="Archived" className="pb-8">
      <h3 className="px-4 pb-3 text-[13px] font-medium text-muted sm:px-6">Archived</h3>
      <ul className="divide-y divide-line border-y border-line">
        {archived.map(({ id, title, amount }) => (
          <li key={id} className="flex min-h-14 items-center gap-3 px-4 py-2 sm:px-6">
            <span className="min-w-0 flex-1 truncate">{title}</span>
            <span className="text-muted tabular-nums">{moneyText(amount)}</span>
            <ActionButton
              variant="ghost"
              aria-label={`Restore ${title}`}
              loadingText="Restoring"
              successText="Restored"
              action={() => restore.mutateAsync(id)}
              onError={(error) => void toast.error(messageFor(error))}
            >
              Restore
            </ActionButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
