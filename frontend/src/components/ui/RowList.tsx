import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import type { LineIcon } from './line-icons';

/** Large rows to press, joined in one soft card. */
export function RowList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">{children}</ul>;
}

interface RowProps {
  icon: LucideIcon | LineIcon;
  /** A text color class for the icon. */
  tone?: string;
  label: ReactNode;
  detail?: ReactNode;
  to?: string;
  onClick?: () => void;
  /** Stands at the end in place of the arrow. */
  end?: ReactNode;
}

export function Row({ icon: Icon, tone, label, detail, to, onClick, end }: RowProps) {
  const look = 'flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-left transition-colors duration-150 focus-visible:-outline-offset-2';
  const press = 'active:bg-field-line/60 [@media(hover:hover)]:hover:bg-field-line/40';
  const inside = (
    <>
      <Icon aria-hidden size={23} strokeWidth={1.5} className={cn('shrink-0', tone)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{label}</span>
        {detail && <span className="block truncate text-[13px] text-muted">{detail}</span>}
      </span>
      {end ?? <ChevronRight aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-muted" />}
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className={cn(look, press)}>
          {inside}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(look, press)}>
          {inside}
        </button>
      ) : (
        <div className={look}>{inside}</div>
      )}
    </li>
  );
}
