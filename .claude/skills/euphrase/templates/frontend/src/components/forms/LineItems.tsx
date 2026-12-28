import { Plus, X } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select, type Option } from '@/components/ui/Select';
import type { Formatters } from '@/lib/format';
import { documentTotals, lineTotal } from '@/lib/money';

export interface LineItem {
  id: string;
  /** A catalog value, or free text without a catalog. */
  item: string;
  quantity: string;
  price: string;
}

export interface CatalogItem extends Option {
  price: string;
}

export const emptyLine = (): LineItem => ({ id: crypto.randomUUID(), item: '', quantity: '1', price: '' });

interface LineItemsProps {
  lines: LineItem[];
  onChange: (lines: LineItem[]) => void;
  catalog?: CatalogItem[];
  currency: string;
  decimals?: number;
  taxRate?: number;
  taxLabel?: string;
  format: Formatters;
  /** Messages by line id. */
  errors?: Record<string, string>;
}

const grid = 'sm:grid sm:grid-cols-[minmax(0,1fr)_88px_136px_136px_32px] sm:items-center sm:gap-3';

/** Rows for invoices, quotes and orders. Enter moves on, and adds a line at the end. */
export function LineItems({
  lines,
  onChange,
  catalog,
  currency,
  decimals = 2,
  taxRate = 0,
  taxLabel = 'Tax',
  format,
  errors = {},
}: LineItemsProps) {
  const body = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);
  useRowMotion(body, lines.map(({ id }) => id).join('|'));
  const totals = documentTotals(lines, taxRate, decimals);
  const money = (value: string) => format.money(Number(value));

  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    const row = body.current?.querySelector<HTMLElement>('[data-row]:last-child');
    row?.querySelector<HTMLElement>('input, [role=combobox]')?.focus();
  }, [lines.length]);

  const change = (id: string, next: Partial<LineItem>) =>
    onChange(lines.map((line) => (line.id === id ? { ...line, ...next } : line)));
  const add = () => {
    focusLast.current = true;
    onChange([...lines, emptyLine()]);
  };
  const onEnter = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (index === lines.length - 1) return add();
    const next = body.current?.children[index + 1];
    const name = event.currentTarget.dataset.cell;
    next?.querySelector<HTMLInputElement>(`[data-cell="${name}"]`)?.focus();
  };

  return (
    <div>
      <div aria-hidden className={`hidden h-9 border-b border-line text-[13px] font-medium text-muted ${grid}`}>
        <span>Item</span>
        <span className="text-right">Quantity</span>
        <span className="text-right">Price</span>
        <span className="text-right">Amount</span>
      </div>
      <div ref={body} role="list" aria-label="Lines">
        {lines.map((line, index) => {
          const name = `line ${index + 1}`;
          const error = errors[line.id];
          return (
            <div key={line.id} role="listitem" data-row={line.id} className="border-b border-line py-3 sm:py-2">
              <div className={`grid grid-cols-[1fr_1fr_44px] gap-2 ${grid}`}>
                <div className="max-sm:col-span-2">
                  {catalog ? (
                    <Select
                      aria-label={`Item, ${name}`}
                      aria-invalid={error ? true : undefined}
                      placeholder="Choose an item"
                      options={catalog}
                      value={line.item || undefined}
                      onChange={(item) =>
                        change(line.id, { item: item ?? '', price: catalog.find(({ value }) => value === item)?.price ?? line.price })
                      }
                    />
                  ) : (
                    <Input
                      aria-label={`Item, ${name}`}
                      aria-invalid={error ? true : undefined}
                      data-cell="item"
                      placeholder="Item or service"
                      value={line.item}
                      onKeyDown={onEnter(index)}
                      onChange={(event) => change(line.id, { item: event.target.value })}
                    />
                  )}
                </div>
                <IconButton
                  icon={X}
                  label={`Remove ${name}`}
                  motion="turn"
                  disabled={lines.length === 1}
                  onClick={() => onChange(lines.filter(({ id }) => id !== line.id))}
                  className="sm:order-last"
                />
                <div>
                  <span aria-hidden className="mb-1 block text-xs text-muted sm:hidden">
                    Quantity
                  </span>
                  <Input
                    aria-label={`Quantity, ${name}`}
                    data-cell="quantity"
                    inputMode="decimal"
                    autoComplete="off"
                    value={line.quantity}
                    onKeyDown={onEnter(index)}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      const quantity = event.target.value.replace(',', '.');
                      if (/^\d*\.?\d{0,3}$/.test(quantity)) change(line.id, { quantity });
                    }}
                    className="text-right tabular-nums"
                  />
                </div>
                <div>
                  <span aria-hidden className="mb-1 block text-xs text-muted sm:hidden">
                    Price
                  </span>
                  <MoneyInput
                    aria-label={`Price, ${name}`}
                    data-cell="price"
                    decimals={decimals}
                    value={line.price}
                    onKeyDown={onEnter(index)}
                    onChange={(price) => change(line.id, { price })}
                  />
                </div>
                <p className="self-center text-right font-medium tabular-nums max-sm:col-span-3 max-sm:pt-1">
                  <span className="sr-only">Amount </span>
                  {money(lineTotal(line, decimals))}
                </p>
              </div>
              {error && (
                <p role="alert" className="mt-1.5 text-xs text-danger">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-start justify-between gap-6 pt-3">
        <Button variant="ghost" icon={Plus} iconMotion="turn" onClick={add} className="-ml-3.5">
          Add line
        </Button>
        <dl aria-live="polite" className="ml-auto w-full tabular-nums sm:w-72">
          {[
            ['Subtotal', totals.subtotal],
            ...(taxRate ? [[`${taxLabel} ${taxRate}%`, totals.tax]] : []),
          ].map(([label = '', value = '0']) => (
            <div key={label} className="flex h-8 items-center justify-between gap-4 text-[13px] text-muted">
              <dt>{label}</dt>
              <dd>{money(value)}</dd>
            </div>
          ))}
          <div className="mt-1 flex h-11 items-center justify-between gap-4 border-t border-line text-base font-semibold">
            <dt>Total {currency}</dt>
            <dd key={totals.total} className="animate-fade-in">
              {money(totals.total)}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
