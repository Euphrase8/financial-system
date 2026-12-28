import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface Crumb {
  label: string;
  to: string;
}

/** Goes to the page the person came from. Opened from outside, it goes to the page above. */
export function BackLink({ label, to, className }: Crumb & { className?: string }) {
  const navigate = useNavigate();
  return (
    <Link
      to={to}
      aria-label={label}
      onClick={(event) => {
        const steps = (window.history.state as { idx?: number } | null)?.idx ?? 0;
        if (steps < 1 || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        void navigate(-1);
      }}
      className={cn('-ml-3 grid size-11 shrink-0 place-items-center rounded-lg text-ink transition-[background-color,scale] duration-150 active:scale-90 active:bg-sunken motion-reduce:active:scale-100 print:hidden', className)}
    >
      <ChevronLeft aria-hidden size={24} strokeWidth={1.75} />
    </Link>
  );
}

/** The way back, in front of the title. Phones show an arrow only. */
export function Breadcrumb({ trail }: { trail: Crumb[] }) {
  const parent = trail.at(-1);
  if (!parent) return null;
  return (
    <nav aria-label="Breadcrumb" className="shrink-0 text-muted print:hidden">
      <BackLink {...parent} className="sm:hidden" />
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
