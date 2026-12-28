import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface Crumb {
  label: string;
  to: string;
}

/** The way back. The current page is left out, because its title is right below. Phones show the parent only. */
export function Breadcrumb({ trail }: { trail: Crumb[] }) {
  const parent = trail.at(-1);
  if (!parent) return null;
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted print:hidden">
      <Link to={parent.to} className="inline-flex h-8 items-center gap-1 transition-colors hover:text-ink sm:hidden">
        <ChevronLeft aria-hidden size={16} strokeWidth={1.75} />
        {parent.label}
      </Link>
      <ol className="flex items-center gap-1.5 max-sm:hidden">
        {trail.map((crumb, index) => (
          <li key={crumb.to} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight aria-hidden size={14} strokeWidth={1.75} className="text-control" />}
            <Link to={crumb.to} className="inline-flex h-8 items-center transition-colors hover:text-ink">
              {crumb.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
