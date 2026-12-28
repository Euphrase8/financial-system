import { useLocation, useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/cn';

interface Part<Id extends string> {
  value: Id;
  label: string;
}

/**
 * Splits a long page into parts on phones and tablets, one at a time. Computers show all of them.
 * The open part is in the address, so Back returns to it. Without a choice, `first` is open.
 */
export function useParts<Id extends string>(parts: Part<Id>[], first: Id) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation() as { state: unknown };
  const part = parts.find(({ value }) => value === params.get('view'))?.value ?? first;
  const open = (next: Id) => {
    setParams((now) => {
      const all = new URLSearchParams(now);
      all.set('view', next);
      return all;
    }, { replace: true, state });
    window.scrollTo(0, 0);
  };
  return {
    part,
    open,
    /** Class for something that belongs to these parts only. */
    only: (...ids: Id[]) => (ids.includes(part) ? '' : 'max-lg:hidden'),
    bar: <PartBar parts={parts} part={part} onOpen={open} />,
  };
}

/** Names over a line. The mark glides to the open one, as it does on Home. */
function PartBar<Id extends string>({ parts, part, onOpen }: { parts: Part<Id>[]; part: Id; onOpen: (part: Id) => void }) {
  return (
    <div role="group" aria-label="Part of this page" className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 flex border-b border-line bg-canvas lg:hidden print:hidden">
      {parts.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          aria-pressed={value === part}
          onClick={() => onOpen(value)}
          className={cn('min-h-11 flex-1 text-[13px] font-medium transition-colors duration-150 focus-visible:-outline-offset-2', value === part ? 'text-ink' : 'text-muted')}
        >
          {label}
        </button>
      ))}
      <span
        aria-hidden
        className="absolute -bottom-px left-0 h-0.5 bg-accent transition-[translate] duration-300 ease-out-expo motion-reduce:transition-none"
        style={{ width: `${100 / parts.length}%`, translate: `${parts.findIndex(({ value }) => value === part) * 100}%` }}
      />
    </div>
  );
}
