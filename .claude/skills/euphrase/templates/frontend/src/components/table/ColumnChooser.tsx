import * as Radix from '@radix-ui/react-popover';
import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import { useRef } from 'react';
import { useRowMotion } from '@/components/motion/use-row-motion';
import type { Column } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { IconButton } from '@/components/ui/IconButton';

export interface ColumnLayout {
  order: string[];
  hidden: string[];
}

export const allColumns: ColumnLayout = { order: [], hidden: [] };

/** Applies a saved layout. Columns added to the product later appear at the end. */
export function arrange<T>(columns: Column<T>[], { order }: ColumnLayout): Column<T>[] {
  const place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  const [first, ...rest] = columns;
  return first ? [first, ...rest.toSorted((a, b) => place(a.id) - place(b.id))] : [];
}

export function visible<T>(columns: Column<T>[], layout: ColumnLayout): Column<T>[] {
  return arrange(columns, layout).filter(({ id }, index) => index === 0 || !layout.hidden.includes(id));
}

interface ColumnChooserProps<T> {
  columns: Column<T>[];
  value: ColumnLayout;
  onChange: (value: ColumnLayout) => void;
}

/** Show, hide and reorder. The first column names the row, so it stays. */
export function ColumnChooser<T>({ columns, value, onChange }: ColumnChooserProps<T>) {
  const list = useRef<HTMLUListElement>(null);
  const shown = arrange(columns, value).slice(1);
  const ids = shown.map(({ id }) => id);
  useRowMotion(list, ids.join('|'));

  const move = (at: number, step: number) => {
    const order = [...ids];
    const [id] = order.splice(at, 1);
    if (id) order.splice(at + step, 0, id);
    onChange({ ...value, order });
  };
  const toggle = (id: string) =>
    onChange({
      ...value,
      hidden: value.hidden.includes(id) ? value.hidden.filter((one) => one !== id) : [...value.hidden, id],
    });

  return (
    <Radix.Root>
      <Radix.Trigger asChild>
        <IconButton icon={Columns3} label="Columns" motion="grow" />
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          align="end"
          sideOffset={6}
          collisionPadding={8}
          aria-label="Columns"
          className="z-40 w-72 origin-(--radix-popover-content-transform-origin) rounded-xl border border-line bg-surface p-1.5 text-sm text-ink shadow-float outline-none data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in"
        >
          <ul ref={list} aria-label="Columns">
            {shown.map((column, index) => (
              <li key={column.id} data-row={column.id} className="group/column flex items-center rounded-lg pr-1 hover:bg-sunken">
                <label className="flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-2.5 sm:h-9">
                  <Checkbox checked={!value.hidden.includes(column.id)} onChange={() => toggle(column.id)} />
                  <span className="truncate">{column.header}</span>
                </label>
                <span className="flex transition-opacity sm:opacity-0 sm:group-focus-within/column:opacity-100 sm:group-hover/column:opacity-100">
                  <IconButton icon={ArrowUp} label={`Move ${column.header} earlier`} disabled={index === 0} onClick={() => move(index, -1)} className="sm:size-7" />
                  <IconButton
                    icon={ArrowDown}
                    label={`Move ${column.header} later`}
                    disabled={index === shown.length - 1}
                    onClick={() => move(index, 1)}
                    className="sm:size-7"
                  />
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-line pt-1.5">
            <Button
              size="sm"
              variant="ghost"
              disabled={value.order.length === 0 && value.hidden.length === 0}
              onClick={() => onChange(allColumns)}
            >
              Reset columns
            </Button>
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
