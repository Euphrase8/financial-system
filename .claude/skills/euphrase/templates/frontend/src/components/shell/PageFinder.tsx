import { Search } from 'lucide-react';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/FormField';
import { cn } from '@/lib/cn';
import type { NavArea } from './navigation';

/** Opens with Ctrl or Command and K. Render once. */
export function PageFinder({ areas, open, onOpenChange }: FinderProps) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      onOpenChange(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Find a page">
      <Results areas={areas} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

interface FinderProps {
  areas: NavArea[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function Results({ areas, onClose }: { areas: NavArea[]; onClose: () => void }) {
  const navigate = useNavigate();
  const id = useId();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const words = query.trim().toLowerCase().split(/\s+/);
  const found = areas
    .flatMap((area) => (area.pages ?? [area]).map((page) => ({ ...page, area: area.pages ? area.label : '' })))
    .filter((page) => words.every((word) => `${page.area} ${page.label}`.toLowerCase().includes(word)))
    .slice(0, 8);

  const go = (to: string) => {
    onClose();
    void navigate(to);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const chosen = found[index];
    if (step && found.length) {
      event.preventDefault();
      setIndex((index + step + found.length) % found.length);
    } else if (event.key === 'Enter' && chosen) {
      event.preventDefault();
      go(chosen.to);
    }
  };

  return (
    <>
      <Input
        role="combobox"
        aria-label="Page name"
        aria-expanded
        aria-controls={`${id}-list`}
        aria-activedescendant={found[index] ? `${id}-${index}` : undefined}
        autoComplete="off"
        value={query}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(0);
        }}
      />
      <div id={`${id}-list`} role="listbox" aria-label="Pages" className="mt-3 grid gap-0.5">
        {found.map((page, position) => (
          <div
            key={page.to}
            id={`${id}-${position}`}
            role="option"
            tabIndex={-1}
            aria-selected={position === index}
            onMouseMove={() => setIndex(position)}
            onClick={() => go(page.to)}
            onKeyDown={onKeyDown}
            className={cn(
              'flex h-11 cursor-default items-center justify-between rounded-md px-3 sm:h-9',
              position === index && 'bg-sunken',
            )}
          >
            {page.label}
            <span className="text-[13px] text-muted">{page.area}</span>
          </div>
        ))}
      </div>
      <p role="status" className={cn('text-muted', found.length ? 'sr-only' : 'py-4 text-center')}>
        {found.length ? `${found.length} pages` : 'No matching page'}
      </p>
    </>
  );
}

interface FinderButtonProps {
  onClick: () => void;
  tone?: 'surface' | 'brand';
  collapsed?: boolean;
}

export function FinderButton({ onClick, tone = 'surface', collapsed = false }: FinderButtonProps) {
  return (
    <button
      type="button"
      aria-label="Find a page"
      title={collapsed ? 'Find a page' : undefined}
      onClick={onClick}
      className={cn(
        'flex h-9 w-full items-center gap-3 rounded-md border px-[11px] text-[13px] transition-colors',
        tone === 'brand'
          ? 'border-brand-ink/20 text-brand-muted hover:border-brand-ink/40 hover:text-brand-ink'
          : 'border-line text-muted hover:border-control hover:text-ink',
      )}
    >
      <Search aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
      {!collapsed && (
        <>
          <span className="flex-1 text-left">Find</span>
          <kbd aria-hidden className="font-sans text-xs">
            Ctrl K
          </kbd>
        </>
      )}
    </button>
  );
}
