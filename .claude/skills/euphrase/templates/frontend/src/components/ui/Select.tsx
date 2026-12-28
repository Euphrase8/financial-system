import { Check, LoaderCircle, Search, type LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { Checkbox } from './Checkbox';
import { Picker, type PickerControl } from './Picker';

export interface Option {
  value: string;
  label: string;
  /** Short second fact on the right: a code, a balance, a role. Also searched. */
  hint?: string;
  /** Options with the same group sit together under its name. Keep them in order. */
  group?: string;
  icon?: LucideIcon;
  disabled?: boolean;
}

interface SharedProps extends PickerControl {
  options: Option[];
  placeholder?: string;
  /** Shown automatically above seven options. */
  searchable?: boolean;
  /** Searches on the server. `options` then holds the answer. */
  onSearch?: (query: string) => void;
  loading?: boolean;
  emptyTitle?: string;
}

interface SelectProps extends SharedProps {
  value?: string;
  onChange: (value: string | undefined) => void;
  clearable?: boolean;
  /** What the closed field shows, when the label alone is too long. */
  display?: (option: Option) => string;
}

/** Choose one. Opens with a search bar when the list is long. */
export function Select({ value, onChange, clearable = false, display, placeholder = 'Choose', ...props }: SelectProps) {
  const { options, searchable, onSearch, loading, emptyTitle, ...control } = props;
  const [open, setOpen] = useState(false);
  // A server search can drop the chosen option from the list.
  const [last, setLast] = useState<Option>();
  const chosen = options.find((option) => option.value === value) ?? (last?.value === value ? last : undefined);

  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={setOpen}
      popup="listbox"
      text={chosen && (display?.(chosen) ?? chosen.label)}
      icon={chosen?.icon}
      placeholder={placeholder}
      onClear={clearable ? () => onChange(undefined) : undefined}
      popupClassName="w-(--radix-popover-trigger-width) min-w-72"
    >
      <OptionList
        label={control['aria-label'] ?? placeholder}
        {...{ options, searchable, onSearch, loading, emptyTitle }}
        selected={value === undefined ? [] : [value]}
        onPick={(option) => {
          setLast(option);
          onChange(option.value);
          setOpen(false);
        }}
      />
    </Picker>
  );
}

interface MultiSelectProps extends SharedProps {
  value: string[];
  onChange: (value: string[]) => void;
}

/** Choose several. Stays open while choosing. */
export function MultiSelect({ value, onChange, placeholder = 'Choose', ...props }: MultiSelectProps) {
  const { options, searchable, onSearch, loading, emptyTitle, ...control } = props;
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const name = (one: string) => options.find((option) => option.value === one)?.label ?? names[one] ?? one;
  const text =
    value.length === 0 ? undefined : value.length <= 2 ? value.map(name).join(', ') : `${value.length} selected`;

  return (
    <Picker
      control={control}
      open={open}
      onOpenChange={setOpen}
      popup="listbox"
      text={text}
      placeholder={placeholder}
      onClear={() => onChange([])}
      popupClassName="w-(--radix-popover-trigger-width) min-w-72"
    >
      <OptionList
        multiple
        label={control['aria-label'] ?? placeholder}
        {...{ options, searchable, onSearch, loading, emptyTitle }}
        selected={value}
        onPick={(option) => {
          setNames((all) => ({ ...all, [option.value]: option.label }));
          onChange(value.includes(option.value) ? value.filter((one) => one !== option.value) : [...value, option.value]);
        }}
      />
    </Picker>
  );
}

/** Ignores case and accents. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface OptionListProps {
  label: string;
  options: Option[];
  selected: string[];
  onPick: (option: Option) => void;
  multiple?: boolean;
  searchable?: boolean;
  onSearch?: (query: string) => void;
  loading?: boolean;
  emptyTitle?: string;
}

function OptionList({
  label,
  options,
  selected,
  onPick,
  multiple = false,
  onSearch,
  searchable = options.length > 7 || onSearch !== undefined,
  loading = false,
  emptyTitle = 'No matches',
}: OptionListProps) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  // Fixed while open, so the bar does not vanish when a search returns few options.
  const [withSearch] = useState(searchable);
  const [query, setQuery] = useState('');
  const needle = plain(query.trim());
  const shown = onSearch ? options : options.filter(({ label: name, hint = '' }) => plain(`${name} ${hint}`).includes(needle));
  const [active, setActive] = useState(() => Math.max(0, options.findIndex(({ value }) => value === selected[0])));
  const at = Math.min(active, Math.max(0, shown.length - 1));
  const current = shown[at];

  useEffect(() => {
    list.current?.querySelector(`[data-index="${at}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [at]);

  const search = useRef(onSearch);
  useEffect(() => {
    search.current = onSearch;
  });
  useEffect(() => {
    if (!search.current) return;
    const timer = setTimeout(() => search.current?.(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const move = (from: number, step: number) => {
    for (let count = 1; count <= shown.length; count++) {
      const next = (from + step * count + shown.length * count) % shown.length;
      if (!shown[next]?.disabled) return setActive(next);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') move(at, 1);
    else if (event.key === 'ArrowUp') move(at, -1);
    else if (event.key === 'Home' && !withSearch) move(-1, 1);
    else if (event.key === 'End' && !withSearch) move(shown.length, -1);
    else if (event.key === 'Enter' || (event.key === ' ' && !withSearch)) {
      if (current && !current.disabled) onPick(current);
    } else if (!withSearch && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const start = shown.findIndex((option, index) => index > at && plain(option.label).startsWith(plain(event.key)));
      const found = start >= 0 ? start : shown.findIndex((option) => plain(option.label).startsWith(plain(event.key)));
      if (found >= 0) setActive(found);
    } else return;
    event.preventDefault();
  };

  const activeId = current && `${id}-${at}`;
  const Glass = loading ? LoaderCircle : Search;

  return (
    <div>
      {withSearch && (
        <div className="relative border-b border-line">
          <Glass
            aria-hidden
            size={16}
            strokeWidth={1.75}
            className={cn('pointer-events-none absolute inset-y-0 left-3.5 my-auto text-muted', loading && 'animate-spin')}
          />
          <input
            data-autofocus
            role="combobox"
            aria-label={`Search ${label}`}
            aria-expanded
            aria-controls={`${id}-list`}
            aria-activedescendant={activeId}
            autoComplete="off"
            placeholder="Search"
            value={query}
            onKeyDown={onKeyDown}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            className="h-11 w-full bg-transparent pr-3 pl-10 text-base outline-none placeholder:text-muted sm:h-10 sm:text-sm"
          />
        </div>
      )}
      <div
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiple || undefined}
        aria-activedescendant={withSearch ? undefined : activeId}
        tabIndex={withSearch ? -1 : 0}
        data-autofocus={withSearch ? undefined : true}
        onKeyDown={withSearch ? undefined : onKeyDown}
        className={cn('scroll-y max-h-72 p-1 outline-none transition-opacity', loading && 'opacity-50')}
      >
        {shown.map((option, index) => {
          const isSelected = selected.includes(option.value);
          const Icon = option.icon;
          return (
            <div key={option.value} role="presentation">
              {option.group && option.group !== shown[index - 1]?.group && (
                <p role="presentation" className="px-2.5 pt-3 pb-1 text-xs font-medium text-muted">
                  {option.group}
                </p>
              )}
              <div
                id={`${id}-${index}`}
                data-index={index}
                role="option"
                tabIndex={-1}
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                onPointerMove={() => !option.disabled && setActive(index)}
                // Keeps focus, and the typing position, in the search bar.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => !option.disabled && onPick(option)}
                onKeyDown={onKeyDown}
                className={cn(
                  'flex min-h-11 cursor-default items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm select-none sm:min-h-9',
                  index === at && !option.disabled && 'bg-sunken',
                  option.disabled && 'opacity-40',
                )}
              >
                {multiple && <Checkbox checked={isSelected} readOnly tabIndex={-1} aria-hidden className="pointer-events-none" />}
                {Icon && <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-muted" />}
                <span className={cn('min-w-0 flex-1 truncate', isSelected && 'font-medium')}>
                  <Match text={option.label} needle={needle} />
                </span>
                {option.hint && (
                  <span className="shrink-0 text-[13px] text-muted tabular-nums">
                    <Match text={option.hint} needle={needle} />
                  </span>
                )}
                {!multiple && (
                  <Check
                    aria-hidden
                    size={16}
                    strokeWidth={2}
                    className={cn('shrink-0 text-accent transition-[opacity,scale]', !isSelected && 'scale-50 opacity-0')}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p role="status" className={cn('text-sm text-muted', shown.length || loading ? 'sr-only' : 'px-3 pt-2 pb-6 text-center')}>
        {loading ? 'Searching' : shown.length ? `${shown.length} options` : emptyTitle}
      </p>
      {multiple && selected.length > 0 && (
        <p aria-hidden className="border-t border-line px-3.5 py-2 text-xs text-muted">
          {selected.length} selected
        </p>
      )}
    </div>
  );
}

/** Shows why an option matched. */
function Match({ text, needle }: { text: string; needle: string }) {
  const start = needle ? plain(text).indexOf(needle) : -1;
  // Letters that split into several when accents are removed would shift the position.
  if (start < 0 || plain(text).length !== text.length) return text;
  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-transparent font-semibold text-accent">{text.slice(start, start + needle.length)}</mark>
      {text.slice(start + needle.length)}
    </>
  );
}
