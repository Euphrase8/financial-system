import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, Download, Ellipsis, FileUp, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DataTable, type Column } from '@/components/shared/DataTable';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { SelectionBar } from '@/components/shared/SelectionBar';
import { StatusText } from '@/components/shared/StatusText';
import { allColumns, ColumnChooser, visible, type ColumnLayout } from '@/components/table/ColumnChooser';
import { ExportMenu } from '@/components/table/ExportMenu';
import { ActiveFilters, FilterPanel, type FilterField, type Filters } from '@/components/table/Filters';
import { ImportDialog, type ImportField } from '@/components/table/ImportDialog';
import { SavedViews, type SavedView } from '@/components/table/SavedViews';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/FormField';
import { IconButton } from '@/components/ui/IconButton';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/Menu';
import { SearchBar } from '@/components/ui/SearchBar';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import { download, toCsv } from '@/lib/csv';
import { createFormatters } from '@/lib/format';
import { useStored } from '@/lib/use-stored';
import { useWide } from '@/lib/use-wide';
import { sampleOrders, type Order } from './orders';

const LIMIT = 10;
const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: 'Africa/Dar_es_Salaam' });
const wait = (ms = 900) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const zone = 'Africa/Dar_es_Salaam';

const fields: FilterField[] = [
  {
    id: 'status',
    label: 'Status',
    kind: 'options',
    options: ['Paid', 'Pending', 'Overdue', 'Draft'].map((label) => ({ value: label.toLowerCase(), label })),
  },
  { id: 'created', label: 'Created', kind: 'period' },
  { id: 'amount', label: 'Amount', kind: 'amount', currency: 'TZS' },
];

interface ListState {
  q: string;
  filters: Filters;
  sort: string;
  layout: ColumnLayout;
}
const initial: ListState = { q: '', filters: {}, sort: '-created_at', layout: allColumns };
const overdue: SavedView<ListState> = {
  id: 'overdue',
  name: 'Overdue, largest first',
  state: { ...initial, filters: { status: ['overdue'] }, sort: '-amount' },
};

const importFields: ImportField[] = [
  { id: 'customer', label: 'Customer', required: true, also: ['Client', 'Name'], example: 'Asha Mushi' },
  {
    id: 'amount',
    label: 'Amount',
    required: true,
    also: ['Total'],
    example: '125000',
    check: (value) => (Number(value.replaceAll(',', '')) > 0 ? undefined : `"${value}" is not an amount`),
  },
];

function passes(order: Order, { status, created, amount }: Filters): boolean {
  if (Array.isArray(status) && !status.includes(order.status)) return false;
  const day = order.created_at.slice(0, 10);
  if (created && 'from' in created && (day < created.from || day > created.to)) return false;
  if (amount && 'min' in amount) {
    if (amount.min && order.amount < Number(amount.min)) return false;
    if (amount.max && order.amount > Number(amount.max)) return false;
  }
  return true;
}
const name = (order: Order) => `order ${order.number}`;

const columns: Column<Order>[] = [
  { id: 'number', header: 'Order', sortable: true, cell: (row) => <span className="font-medium tabular-nums">{row.number}</span> },
  { id: 'customer', header: 'Customer', sortable: true, cell: (row) => row.customer },
  {
    id: 'status',
    header: 'Status',
    cell: (row) => (
      <span key={row.status} className="inline-block animate-step">
        <StatusText status={row.status} />
      </span>
    ),
  },
  { id: 'created_at', header: 'Created', sortable: true, priority: 3, cell: (row) => format.date(row.created_at) },
  { id: 'amount', header: 'Amount', sortable: true, align: 'right', priority: 2, cell: (row) => format.money(row.amount) },
];

function compare(a: Order, b: Order, sort: string): number {
  const down = sort.startsWith('-');
  const key = (down ? sort.slice(1) : sort) as 'number' | 'customer' | 'created_at' | 'amount';
  const [x, y] = [a[key], b[key]];
  const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
  return (order || a.number - b.number) * (down ? -1 : 1);
}

/** Preview with records in memory. Real lists search, sort and page on the server. */
export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>();
  const [list, setList] = useState(initial);
  const { q, filters, sort, layout } = list;
  const wide = useWide();
  const [views, setViews] = useStored<SavedView<ListState>[]>('gallery:order-views', [overdue]);
  const [viewId, setViewId] = useState<string>();
  const [importing, setImporting] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyRows, setBusyRows] = useState<Set<string>>(new Set());
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Order>();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setOrders(sampleOrders), 1100);
    return () => clearTimeout(timer);
  }, []);

  const matches = useMemo(
    () =>
      orders
        ?.filter((o) => passes(o, filters))
        .filter((o) => `${o.number} ${o.customer}`.toLowerCase().includes(q.trim().toLowerCase()))
        .sort((a, b) => compare(a, b, sort)),
    [orders, filters, q, sort],
  );
  const pages = Math.max(1, Math.ceil((matches?.length ?? 0) / LIMIT));
  const current = Math.min(page, pages);
  const chosen = orders?.filter((o) => selected.has(o.id)) ?? [];

  const reset = () => {
    setPage(1);
    setSelected(new Set());
  };
  const change = (next: Partial<ListState>) => {
    setList((now) => ({ ...now, ...next }));
    reset();
  };
  const setPaid = (ids: Set<string>) =>
    setOrders((all) => all?.map((o) => (ids.has(o.id) ? { ...o, status: 'paid' } : o)));

  const payOne = async (order: Order) => {
    setBusyRows((rows) => new Set(rows).add(order.id));
    await wait();
    setPaid(new Set([order.id]));
    setBusyRows((rows) => new Set([...rows].filter((id) => id !== order.id)));
  };

  const copyNumber = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(String(order.number));
      toast.success(`Order ${order.number} copied`);
    } catch {
      toast.error('Could not copy', { description: 'The browser blocked the clipboard.' });
    }
  };

  const remove = (ids: Set<string>) => {
    const removed = orders?.filter((o) => ids.has(o.id)) ?? [];
    setOrders((all) => all?.filter((o) => !ids.has(o.id)));
    setSelected(new Set());
    toast.success(removed.length === 1 ? `Order ${removed[0]?.number} deleted` : `${removed.length} orders deleted`, {
      duration: 8000,
      action: { label: 'Undo', onClick: () => setOrders((all) => [...(all ?? []), ...removed]) },
    });
  };

  const exportRows = async (rows: Order[]) => {
    await wait();
    download(
      'orders.csv',
      toCsv([
        ['Order', 'Customer', 'Status', 'Amount', 'Created'],
        ...rows.map((o) => [o.number, o.customer, o.status, o.amount, o.created_at]),
      ]),
    );
  };
  const add = (customer: string, amount: number) =>
    setOrders((all = []) => {
      const number = Math.max(1000, ...all.map((o) => o.number)) + 1;
      return [...all, { id: `new-${number}`, number, customer, amount, status: 'pending', created_at: new Date().toISOString() }];
    });

  const refresh = async () => {
    setRefreshing(true);
    await wait();
    setRefreshing(false);
  };

  return (
    <div className="mx-auto max-w-screen-xl pb-24">
      <PageHeader
        title="Orders"
        actions={
          <>
            <IconButton icon={RefreshCw} label="Refresh" motion="turn" loading={refreshing} onClick={() => void refresh()} className="max-sm:hidden" />
            <IconButton icon={FileUp} label="Import orders" motion="up" onClick={() => setImporting(true)} />
            <ExportMenu
              all={orders?.length ?? 0}
              results={matches?.length ?? 0}
              selected={chosen.length}
              onExport={(scope) => exportRows({ all: orders, results: matches, selected: chosen }[scope] ?? [])}
            />
            <Button variant="primary" icon={Plus} iconMotion="turn" onClick={() => setAdding(true)}>
              Add order
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 border-b border-line px-4 py-2.5 sm:gap-x-2 sm:px-6 print:hidden">
        <div className="-ml-3.5 min-w-0">
          <SavedViews
            allLabel="All orders"
            views={views}
            onViewsChange={setViews}
            state={list}
            initial={initial}
            openId={viewId}
            onOpen={(view) => {
              setViewId(view?.id);
              change(view?.state ?? initial);
            }}
          />
        </div>
        <SearchBar
          folding={wide}
          label="Search orders"
          value={q}
          loading={searching}
          onSearch={(value) => {
            change({ q: value });
            setSearching(true);
            setTimeout(() => setSearching(false), 700);
          }}
          className="order-last sm:order-none sm:ml-auto"
        />
        <div className="ml-auto flex items-center gap-2 sm:ml-0">
          <FilterPanel fields={fields} value={filters} onChange={(value) => change({ filters: value })} timeZone={zone} />
          <ColumnChooser columns={columns} value={layout} onChange={(value) => setList((now) => ({ ...now, layout: value }))} />
        </div>
      </div>
      <ActiveFilters fields={fields} value={filters} onChange={(value) => change({ filters: value })} />

      <DataTable
        label="orders"
        columns={visible(columns, layout)}
        rows={matches?.slice((current - 1) * LIMIT, current * LIMIT)}
        rowKey={(row) => row.id}
        sort={sort}
        onSortChange={(value) => {
          setList((now) => ({ ...now, sort: value }));
          setPage(1);
        }}
        refreshing={refreshing || searching}
        busyRows={busyRows}
        selection={{ selected, onChange: setSelected, labelFor: name }}
        rowActions={(row) => (
          <Menu trigger={<IconButton icon={Ellipsis} label={`Actions for ${name(row)}`} disabled={busyRows.has(row.id)} />}>
            <MenuItem icon={Check} motion="grow" disabled={row.status === 'paid'} onSelect={() => void payOne(row)}>
              Mark as paid
            </MenuItem>
            <MenuItem icon={Copy} motion="grow" onSelect={() => void copyNumber(row)}>
              Copy number
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              icon={Trash2}
              motion="tilt"
              danger
              onSelect={() => {
                setDeleting(row);
                setConfirming(true);
              }}
            >
              Delete
            </MenuItem>
          </Menu>
        )}
        emptyTitle={orders?.length ? 'No matching orders' : 'No orders yet'}
        emptyAction={
          orders?.length ? (
            <Button
              onClick={() => change({ q: '', filters: {} })}
            >
              Clear filters
            </Button>
          ) : undefined
        }
        footer={matches && <Pagination page={current} limit={LIMIT} total={matches.length} onPageChange={setPage} />}
      />
      <p className="px-4 py-3 text-xs text-muted sm:px-6">Sample data. Changes last until the page reloads.</p>

      <SelectionBar count={chosen.length} onClear={() => setSelected(new Set())}>
        <ActionButton
          size="sm"
          icon={Check}
          iconMotion="grow"
          loadingText="Updating"
          successText="Updated"
          action={async () => {
            await wait();
            setPaid(selected);
          }}
          onDone={() => setSelected(new Set())}
        >
          Mark as paid
        </ActionButton>
        <ActionButton size="sm" icon={Download} iconMotion="down" loadingText="Exporting" successText="Exported" action={() => exportRows(chosen)}>
          Export
        </ActionButton>
        <Button size="sm" variant="danger" icon={Trash2} iconMotion="tilt" onClick={() => remove(selected)}>
          Delete
        </Button>
      </SelectionBar>

      <AddOrder
        open={adding}
        onOpenChange={setAdding}
        onAdd={(customer, amount) => {
          change({ q: '', filters: {}, sort: '-number' });
          add(customer, amount);
        }}
      />

      <ImportDialog
        open={importing}
        onOpenChange={setImporting}
        what="orders"
        fields={importFields}
        onImport={async (rows) => {
          await wait(600);
          for (const row of rows) add(row.customer ?? '', Number((row.amount ?? '').replaceAll(',', '')));
        }}
      />

      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          setConfirming(open);
          if (!open && deleting && !orders?.some((o) => o.id === deleting.id)) setDeleting(undefined);
        }}
        title={`Delete order ${deleting?.number ?? ''}?`}
        confirmText="Delete order"
        loadingText="Deleting"
        successText="Deleted"
        onConfirm={async () => {
          await wait();
          if (deleting) remove(new Set([deleting.id]));
        }}
      >
        The order leaves this list. You can undo it for a few seconds.
      </ConfirmDialog>
    </div>
  );
}

const schema = z.object({
  customer: z.string().trim().min(1, 'Enter a customer'),
  amount: z.coerce.number<string>('Enter an amount').positive('Enter an amount above zero'),
});

interface AddOrderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (customer: string, amount: number) => void;
}

function AddOrder({ open, onOpenChange, onAdd }: AddOrderProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Add order">
      <AddOrderForm onAdd={onAdd} onClose={() => onOpenChange(false)} />
    </Dialog>
  );
}

function AddOrderForm({ onAdd, onClose }: { onAdd: AddOrderProps['onAdd']; onClose: () => void }) {
  const { register, handleSubmit, getValues, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { customer: '', amount: '' },
  });
  const { errors } = formState;
  const { state, run } = useAction(
    async () => {
      await wait(1200);
      const { customer, amount } = schema.parse(getValues());
      onAdd(customer, amount);
    },
    { holdMs: 700, onDone: onClose },
  );
  return (
    <form noValidate className="grid gap-4" onSubmit={(event) => void handleSubmit(run)(event)}>
      <FormField label="Customer" error={errors.customer?.message}>
        {(control) => <Input {...control} autoComplete="off" {...register('customer')} />}
      </FormField>
      <FormField label="Amount (TZS)" error={errors.amount?.message}>
        {(control) => <Input {...control} inputMode="numeric" autoComplete="off" {...register('amount')} />}
      </FormField>
      <div className="mt-2 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved">
          Save order
        </Button>
      </div>
    </form>
  );
}
