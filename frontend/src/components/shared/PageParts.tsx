import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Segmented } from '@/components/ui/Segmented';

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
  const part = parts.find(({ value }) => value === params.get('view'))?.value ?? first;
  const open = (next: Id) => {
    setParams((now) => {
      const all = new URLSearchParams(now);
      all.set('view', next);
      return all;
    }, { replace: true });
    window.scrollTo(0, 0);
  };
  return {
    part,
    open,
    /** Class for something that belongs to these parts only. */
    only: (...ids: Id[]) => (ids.includes(part) ? '' : 'max-lg:hidden'),
    bar: (
      <PartBar>
        <Segmented label="Part of this page" options={parts} value={part} onChange={open} fill />
      </PartBar>
    ),
  };
}

function PartBar({ children }: { children: ReactNode }) {
  return <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-10 border-b border-line bg-canvas px-4 py-2 sm:px-6 lg:hidden print:hidden">{children}</div>;
}
