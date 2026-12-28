import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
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

/** Bottom bar with a thumb-sized Add button on phones and tablets, sidebar on computers. */
export function MoneyShell({ areas, name, onAdd, children }: MoneyShellProps) {
  const inBar = areas.filter((area) => area.inBar !== false);
  const half = Math.ceil(inBar.length / 2);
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
          <img src="/icon.svg" alt="" className="size-6 rounded-md" />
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
        className="min-w-0 flex-1 pt-[env(safe-area-inset-top)] pb-[calc(5.5rem+env(safe-area-inset-bottom))] outline-none lg:pb-0 print:p-0"
      >
        <div className="mx-auto w-full max-w-[1280px]">{children}</div>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        <div className="mx-auto flex h-16 max-w-lg items-stretch">
          <Tabs areas={areas} shown={inBar.slice(0, half)} />
          {onAdd && (
            <div className="flex w-20 items-center justify-center">
              <button
                type="button"
                aria-label="Add"
                onClick={onAdd}
                className="grid size-14 -translate-y-3 place-items-center rounded-full bg-primary text-primary-ink shadow-float transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover active:scale-[0.94] motion-reduce:active:scale-100"
              >
                <Plus aria-hidden size={26} strokeWidth={2} />
              </button>
            </div>
          )}
          <Tabs areas={areas} shown={inBar.slice(half)} />
        </div>
      </nav>
    </div>
  );
}

function Tabs({ areas, shown }: { areas: NavArea[]; shown: NavArea[] }) {
  const { area: current } = useCurrent(areas);
  const tabs = shown.map((area) => {
    const { label, to, icon: Icon } = area;
    return (
      <li key={to} className="flex flex-1">
        <Link
          to={to}
          aria-current={area === current ? 'page' : undefined}
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-1 text-[11px] text-muted transition-colors focus-visible:-outline-offset-2',
            area === current && 'font-medium text-accent',
          )}
        >
          <Icon aria-hidden size={20} strokeWidth={1.75} />
          {label}
        </Link>
      </li>
    );
  });
  // Equal halves keep the Add button in the middle whatever the number of areas.
  return <ul className="flex flex-1">{tabs}</ul>;
}
