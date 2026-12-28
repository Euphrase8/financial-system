import { Link, useParams } from 'react-router-dom';
import { SystemPage } from '@/components/system/SystemPage';
import type { SystemKind } from '@/components/system/SystemScene';
import { cn } from '@/lib/cn';

const kinds: { id: SystemKind; name: string }[] = [
  { id: 'not-found', name: 'Not found' },
  { id: 'no-access', name: 'No access' },
  { id: 'offline', name: 'Offline' },
  { id: 'error', name: 'Error' },
  { id: 'maintenance', name: 'Maintenance' },
];
const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));

export function SystemDemo({ kind }: { kind?: SystemKind }) {
  const params = useParams();
  const current = kind ?? kinds.find(({ id }) => id === params.kind)?.id ?? 'not-found';
  return (
    <>
      <nav aria-label="System pages" className="fixed inset-x-0 top-0 z-10">
        <ul className="flex gap-5 overflow-x-auto px-6 py-3 text-[13px] sm:justify-center">
          {kinds.map(({ id, name }) => (
            <li key={id} className="shrink-0">
              <Link
                to={`/system/${id}`}
                aria-current={id === current ? 'page' : undefined}
                className={cn('inline-flex h-9 items-center text-muted hover:text-ink', id === current && 'font-medium text-accent')}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <SystemPage
        key={current}
        kind={current}
        onRetry={current === 'error' ? () => window.location.reload() : undefined}
        onAskAccess={wait}
        reference={current === 'error' ? 'req-7f3a-91c2' : undefined}
      />
    </>
  );
}
