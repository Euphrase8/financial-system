import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BrandMark } from '@/components/shared/BrandMark';
import { cn } from '@/lib/cn';
import { AreaList } from './AreaList';
import { useCurrent, type NavArea } from './navigation';

interface MoneyShellProps {
  areas: NavArea[];
  name: string;
  /** Opens the entry form. Without it there is no Add button. */
  onAdd?: () => void;
  children: ReactNode;
}

/** Floating bar with a thumb-sized Add button on phones and tablets, sidebar on computers. */
export function MoneyShell({ areas, name, onAdd, children }: MoneyShellProps) {
  const inBar = areas.filter((area) => area.inBar !== false);
  return (
    <div className="min-h-dvh bg-canvas lg:flex print:block">
      <a
        href="#content"
        className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-accent px-4 py-2 text-accent-ink focus:translate-y-0"
      >
        Skip to content
      </a>

      {/* Behind the clock of an installed phone app, so nothing shows above the page header. */}
      <div aria-hidden className="fixed inset-x-0 top-0 z-20 h-[env(safe-area-inset-top)] bg-canvas print:hidden" />

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line lg:flex print:hidden">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line px-5">
          <BrandMark className="size-7" />
          <span className="truncate font-semibold tracking-tight">{name}</span>
        </div>
        {onAdd && (
          <div className="p-3">
            <Button variant="primary" icon={Plus} iconMotion="turn" onClick={onAdd} className="w-full">
              Add
            </Button>
          </div>
        )}
        <nav aria-label="Main" className="scroll-y min-h-0 flex-1 px-3 pb-3">
          <AreaList areas={areas} />
        </nav>
      </aside>

      <main
        id="content"
        tabIndex={-1}
        className="min-w-0 flex-1 pt-[env(safe-area-inset-top)] pb-[calc(var(--dock)+1.25rem)] outline-none lg:pb-0 print:p-0"
      >
        <div className="mx-auto w-full max-w-[1280px]">{children}</div>
      </main>

      <Dock areas={areas} shown={inBar} onAdd={onAdd} />
    </div>
  );
}

/** A glass bar that floats over the page. Icons only, so every link carries its name for screen readers. */
function Dock({ areas, shown, onAdd }: { areas: NavArea[]; shown: NavArea[]; onAdd?: () => void }) {
  const { area: current } = useCurrent(areas);
  const half = Math.ceil(shown.length / 2);
  // Equal halves keep the Add button in the middle whatever the number of areas.
  const slots: (NavArea | 'add')[] = onAdd ? [...shown.slice(0, half), 'add', ...shown.slice(half)] : shown;
  const at = slots.findIndex((slot) => slot === current);
  return (
    <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-5 pb-(--dock-gap) lg:hidden print:hidden">
      <ul className="glass pointer-events-auto [view-transition-name:dock] relative grid h-15 w-full max-w-sm auto-cols-fr grid-flow-col items-center rounded-full p-1.5">
        <li
          aria-hidden
          className={cn('pointer-events-none absolute inset-y-1.5 left-1.5 transition-[translate,opacity] duration-400 ease-out-expo motion-reduce:transition-none', at < 0 && 'opacity-0')}
          style={{ width: `calc((100% - 0.75rem) / ${slots.length})`, translate: `${Math.max(at, 0) * 100}%` }}
        >
          <span className="block size-full rounded-full bg-(--glass-pill)" />
        </li>
        {slots.map((slot) => {
          if (slot === 'add') {
            return (
              <li key="add" className="relative grid h-full place-items-center">
                <button
                  type="button"
                  aria-label="Add"
                  onClick={onAdd}
                  className="grid size-12 place-items-center rounded-full bg-primary text-primary-ink shadow-button transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover active:scale-90 motion-reduce:active:scale-100"
                >
                  <Plus aria-hidden size={24} strokeWidth={2.25} />
                </button>
              </li>
            );
          }
          const { label, to, icon: Icon } = slot;
          const active = slot === current;
          return (
            <li key={to} className="relative h-full">
              <Link
                to={to}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className="group grid size-full place-items-center rounded-full text-ink focus-visible:-outline-offset-2"
              >
                <Icon
                  aria-hidden
                  size={24}
                  strokeWidth={active ? 2.4 : 1.75}
                  className="transition-[scale,stroke-width] duration-200 ease-out group-active:scale-85 motion-reduce:group-active:scale-100"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
