import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface Crumb {
  label: string;
  to: string;
}

/** The way back, in front of the title. Phones show an arrow to the parent only. */
export function Breadcrumb({ trail }: { trail: Crumb[] }) {
  const parent = trail.at(-1);
  if (!parent) return null;
  return (
    <nav aria-label="Breadcrumb" className="shrink-0 text-muted print:hidden">
      <Link to={parent.to} aria-label={parent.label} className="-ml-3 grid size-11 place-items-center transition-colors hover:text-ink sm:hidden">
        <ChevronLeft aria-hidden size={20} strokeWidth={1.75} />
      </Link>
      <ol className="flex items-center max-sm:hidden">
        {trail.map((crumb) => (
          <li key={crumb.to} className="flex items-center">
            <Link to={crumb.to} className="inline-flex h-9 items-center transition-colors hover:text-ink">
              {crumb.label}
            </Link>
            <ChevronRight aria-hidden size={16} strokeWidth={1.75} className="mx-1.5 text-control" />
          </li>
        ))}
      </ol>
    </nav>
  );
}
