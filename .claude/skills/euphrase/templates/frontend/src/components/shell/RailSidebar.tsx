import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useCurrent, type NavArea } from './navigation';

interface RailSidebarProps {
  areas: NavArea[];
  mark: ReactNode;
  finder: ReactNode;
  footer?: ReactNode;
}

/** A slim rail of areas, with the pages of the open area beside it. */
export function RailSidebar({ areas, mark, finder, footer }: RailSidebarProps) {
  const { area: current, to: currentTo } = useCurrent(areas);
  return (
    <>
      <div className="flex w-20 flex-col items-center border-r border-line bg-sunken py-4">
        {mark}
        <nav aria-label="Areas" className="scroll-y mt-5 min-h-0 w-full flex-1">
          <ul className="grid gap-1 px-2">
            {areas.map((area) => (
              <li key={area.label}>
                <Link
                  to={area.to}
                  aria-current={area === current ? 'true' : undefined}
                  className={cn(
                    'group/control flex h-14 flex-col items-center justify-center gap-1 rounded-md text-[11px] text-muted transition-colors hover:text-ink',
                    area === current && 'bg-surface font-medium text-accent shadow-[0_0_0_1px_var(--line)] hover:text-accent',
                  )}
                >
                  <area.icon
                    aria-hidden
                    size={20}
                    strokeWidth={1.75}
                    className="transition-transform duration-200 group-hover/control:scale-110"
                  />
                  <span className="max-w-full truncate px-1">{area.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {current?.pages && (
        <div className="flex w-52 flex-col border-r border-line">
          <div key={current.label} className="flex min-h-0 flex-1 animate-fade-in flex-col">
            <p className="flex h-14 shrink-0 items-center px-5 text-base font-semibold">{current.label}</p>
            <div className="px-3">{finder}</div>
            <nav aria-label={current.label} className="scroll-y min-h-0 flex-1 px-3 py-3">
              <ul className="grid gap-0.5">
                {current.pages.map((page) => (
                  <li key={page.to}>
                    <Link
                      to={page.to}
                      aria-current={page.to === currentTo ? 'page' : undefined}
                      className={cn(
                        'flex h-9 items-center rounded-md px-3 text-sm text-muted transition-colors hover:bg-sunken hover:text-ink',
                        page.to === currentTo && 'bg-sunken font-medium text-ink',
                      )}
                    >
                      <span className="truncate">{page.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          {footer && <div className="border-t border-line p-3">{footer}</div>}
        </div>
      )}
    </>
  );
}
