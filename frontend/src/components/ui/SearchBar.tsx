import { LoaderCircle, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/cn';

interface SearchBarProps {
  /** What is searched, such as "Search orders". */
  label: string;
  value: string;
  /** Called after a short pause in typing, at once on Enter or clear. */
  onSearch: (value: string) => void;
  loading?: boolean;
  /** Rests as an icon and unfolds when needed. Without it the bar is always open. */
  folding?: boolean;
  /** The side the icon rests on. */
  side?: 'left' | 'right';
  className?: string;
}

/**
 * Folded icon, open bar, then loading in place. The full width is reserved, so
 * nothing around it moves: the bar is uncovered and the icon glides across.
 */
export function SearchBar({ label, value, onSearch, loading = false, folding = false, side = 'right', className }: SearchBarProps) {
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState(value);
  const [known, setKnown] = useState(value);
  const [wanted, setWanted] = useState(false);
  // Follows changes from outside, such as "Clear filters", without losing typing.
  if (known !== value) {
    setKnown(value);
    setDraft(value);
  }

  const send = useRef(onSearch);
  useEffect(() => {
    send.current = onSearch;
  });
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => send.current(draft), 300);
    return () => clearTimeout(timer);
  }, [draft, value]);

  const open = !folding || wanted || draft !== '';
  const folded = !open;

  const unfold = () => {
    flushSync(() => setWanted(true));
    input.current?.focus();
  };
  const clear = () => {
    setDraft('');
    if (value !== '') onSearch('');
    input.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && draft !== value) onSearch(draft);
    if (event.key !== 'Escape' || (!draft && !folding)) return;
    event.preventDefault();
    if (draft) return clear();
    flushSync(() => setWanted(false));
    toggle.current?.focus();
  };

  const ease = 'duration-350 ease-out-expo motion-reduce:transition-none';
  return (
    <div role="search" className={cn('@container relative block h-12 w-full sm:h-10 sm:w-64', className)}>
      <div
        inert={folded}
        className={cn(
          'absolute inset-0 overflow-hidden rounded-control border border-field-line bg-field transition-[clip-path,opacity,border-color,background-color,box-shadow] hover:border-control contrast-more:border-ink',
          'focus-within:border-accent focus-within:bg-surface focus-within:shadow-field',
          ease,
          folded
            ? cn('opacity-0', side === 'right' ? '[clip-path:inset(0_0_0_calc(100%-40px))]' : '[clip-path:inset(0_calc(100%-40px)_0_0)]')
            : '[clip-path:inset(-4px)]',
        )}
      >
        <input
          ref={input}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          aria-label={label}
          placeholder="Search"
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => setWanted(false)}
          className="size-full bg-transparent pr-10 pl-10 text-base outline-none placeholder:text-muted sm:text-sm"
        />
        {loading && (
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
            <span className="block h-full w-1/3 animate-sweep rounded-full bg-accent" />
          </span>
        )}
      </div>

      <button
        ref={toggle}
        type="button"
        aria-label={label}
        title={folded ? label : undefined}
        inert={!folded}
        onClick={unfold}
        className={cn(
          'group/control absolute inset-y-0 left-0 grid w-11 place-items-center rounded-control text-muted transition-[translate,color,background-color] hover:bg-sunken hover:text-ink sm:w-10',
          ease,
          folded && side === 'right' && 'translate-x-[calc(100cqw-100%)]',
        )}
      >
        <span className="grid">
          <Search
            aria-hidden
            size={16}
            strokeWidth={1.75}
            className={cn('col-start-1 row-start-1 transition-[opacity,scale] duration-200', loading && 'scale-50 opacity-0')}
          />
          <span
            className={cn('col-start-1 row-start-1 transition-[opacity,scale] duration-200', !loading && 'scale-50 opacity-0')}
          >
            <LoaderCircle aria-hidden size={16} strokeWidth={1.75} className={cn('text-accent', loading && 'animate-spin')} />
          </span>
        </span>
      </button>

      {draft !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onPointerDown={(event) => event.preventDefault()}
          onClick={clear}
          className="absolute inset-y-0 right-0 grid w-10 animate-fade-in place-items-center text-muted transition-colors hover:text-ink"
        >
          <X aria-hidden size={14} strokeWidth={2} />
        </button>
      )}
      <span role="status" className="sr-only">
        {loading ? 'Searching' : ''}
      </span>
    </div>
  );
}
