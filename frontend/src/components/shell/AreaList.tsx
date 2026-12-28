import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { useCurrent, type NavArea } from './navigation';

interface AreaListProps {
  areas: NavArea[];
  /** `brand` is for the dark floating sidebar. */
  tone?: 'surface' | 'brand';
  /** Icons only. */
  collapsed?: boolean;
  onNavigate?: () => void;
}

/** Areas that open to show their pages, one at a time. */
export function AreaList({ areas, tone = 'surface', collapsed = false, onNavigate }: AreaListProps) {
  const { area: current, to: currentTo } = useCurrent(areas);
  const [open, setOpen] = useState(current?.label);
  const [seen, setSeen] = useState(current?.label);
  if (seen !== current?.label) {
    setSeen(current?.label);
    setOpen(current?.label);
  }
  const id = useId();
  const brand = tone === 'brand';
  const row = cn(
    'flex h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm transition-colors lg:h-9',
    brand ? 'text-brand-muted hover:bg-brand-ink/8 hover:text-brand-ink' : 'text-muted hover:bg-sunken hover:text-ink',
  );
  const active = brand ? 'bg-brand-ink/12 font-medium text-brand-ink' : 'bg-sunken font-medium text-ink';

  return (
    <ul className="grid gap-0.5">
      {areas.map((area) => {
        const { label, icon: Icon, to, pages } = area;
        const isCurrent = area === current;
        const glyph = <Icon aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />;
        if (!pages || collapsed) {
          return (
            <li key={label}>
              <Link
                to={to}
                title={collapsed ? label : undefined}
                aria-label={collapsed ? label : undefined}
                aria-current={isCurrent ? (currentTo === to ? 'page' : 'true') : undefined}
                onClick={onNavigate}
                className={cn(row, isCurrent && active)}
              >
                {glyph}
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            </li>
          );
        }
        const expanded = open === label;
        return (
          <li key={label}>
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`${id}-${label}`}
              onClick={() => setOpen(expanded ? undefined : label)}
              className={cn(row, isCurrent && (brand ? 'text-brand-ink' : 'text-ink'), isCurrent && 'font-medium')}
            >
              {glyph}
              <span className="flex-1 truncate">{label}</span>
              <ChevronDown
                aria-hidden
                size={16}
                strokeWidth={1.75}
                className={cn('shrink-0 transition-transform duration-200', expanded && 'rotate-180')}
              />
            </button>
            <div
              id={`${id}-${label}`}
              inert={!expanded}
              className={cn(
                'grid transition-[grid-template-rows,opacity] duration-250 ease-out-expo',
                expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0',
              )}
            >
              <ul className="overflow-hidden">
                {pages.map((page) => (
                  <li key={page.to} className="pt-0.5">
                    <Link
                      to={page.to}
                      aria-current={page.to === currentTo ? 'page' : undefined}
                      onClick={onNavigate}
                      className={cn(row, 'pl-[42px]', page.to === currentTo && active)}
                    >
                      <span className="truncate">{page.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
