import { Pencil, Plus, Printer, Send } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LineItems, emptyLine, type CatalogItem, type LineItem } from '@/components/forms/LineItems';
import { UnsavedChanges } from '@/components/forms/UnsavedChanges';
import { Wizard } from '@/components/forms/Wizard';
import { Attachments, type Attachment } from '@/components/record/Attachments';
import { Comments, type Comment } from '@/components/record/Comments';
import { DetailList, RecordLayout } from '@/components/record/RecordLayout';
import { Timeline, type Activity } from '@/components/record/Timeline';
import { Breadcrumb } from '@/components/shared/Breadcrumb';
import { DataTable } from '@/components/shared/DataTable';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusText } from '@/components/shared/StatusText';
import { PrintDocument } from '@/components/system/PrintDocument';
import { ActionButton } from '@/components/ui/ActionButton';
import { AvatarStack } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { FileUpload } from '@/components/ui/FileUpload';
import { FormField, Input } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { isPhone, PhoneInput } from '@/components/ui/PhoneInput';
import { RadioGroup } from '@/components/ui/Radio';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { toast } from '@/components/ui/toast';
import { useAction } from '@/components/ui/use-action';
import { addDays, formatDay, today } from '@/lib/dates';
import { createFormatters } from '@/lib/format';
import { documentTotals, lineTotal } from '@/lib/money';
import type { UploadContext } from '@/lib/upload';

const zone = 'Africa/Dar_es_Salaam';
const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: zone });
const wait = (ms = 900) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const now = today(zone);
const day = (value: string) => formatDay(value, 'en-GB');
const plain = (value: string) => Number(value).toLocaleString('en-GB', { minimumFractionDigits: 2 });
const money = (value: string) => format.money(Number(value));

/** Moves a progress bar without sending the file anywhere. Names with "fail" fail once. */
export async function pretendUpload(file: File, { onProgress, signal }: UploadContext) {
  for (let part = 0.1; part <= 1; part += 0.1) {
    await wait(140);
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (part > 0.5 && /fail/i.test(file.name)) throw new Error('The connection was lost');
    onProgress(part);
  }
}

const customers = ['Asha Mushi', 'Baraka Said', 'Juma Bakari', 'Neema John', 'Rehema Ally', 'Salma Hassan', 'Tumaini Joseph', 'Zawadi Omari'];
const catalog: CatalogItem[] = [
  { value: 'chair', label: 'Office chair', hint: 'CH-01', price: '285000.00' },
  { value: 'desk', label: 'Standing desk', hint: 'DK-04', price: '940000.00' },
  { value: 'lamp', label: 'Desk lamp', hint: 'LM-02', price: '62500.00' },
  { value: 'cable', label: 'Power cable, per meter', hint: 'CB-11', price: '3450.50' },
  { value: 'setup', label: 'Delivery and setup', hint: 'SV-01', price: '75000.00' },
];
const sold: LineItem[] = [
  { id: 'a', item: 'chair', quantity: '6', price: '285000.00' },
  { id: 'b', item: 'cable', quantity: '12.5', price: '3450.50' },
  { id: 'c', item: 'setup', quantity: '1', price: '75000.00' },
];
const VAT = 18;
const totals = documentTotals(sold, VAT);
const itemName = (id: string) => catalog.find(({ value }) => value === id)?.label ?? id;

const invoices = customers.slice(0, 6).map((customer, index) => ({
  number: 1042 - index,
  customer,
  status: ['pending', 'paid', 'overdue', 'paid', 'draft', 'paid'][index] ?? 'draft',
  due: addDays(now, 12 - index * 9),
  total: index === 0 ? Number(totals.total) : 240_000 + index * 418_250,
}));

export function InvoicesPage({ base }: { base: string }) {
  return (
    <div className="mx-auto max-w-screen-xl">
      <PageHeader
        title="Invoices"
        actions={
          <Button asChild variant="primary">
            <Link to={`${base}/new`}>
              <Plus aria-hidden size={16} strokeWidth={1.75} />
              New invoice
            </Link>
          </Button>
        }
      />
      <DataTable
        label="invoices"
        rows={invoices}
        rowKey={(row) => String(row.number)}
        emptyTitle="No invoices yet"
        columns={[
          {
            id: 'number',
            header: 'Invoice',
            cell: (row) => (
              <Link to={`${base}/${row.number}`} className="inline-flex min-h-10 items-center font-medium tabular-nums hover:text-accent">
                {row.number}
              </Link>
            ),
          },
          { id: 'customer', header: 'Customer', cell: (row) => row.customer },
          { id: 'status', header: 'Status', cell: (row) => <StatusText status={row.status} /> },
          { id: 'due', header: 'Due', priority: 2, cell: (row) => day(row.due) },
          { id: 'total', header: 'Total', align: 'right', priority: 2, cell: (row) => format.money(row.total) },
        ]}
      />
    </div>
  );
}

export function NewInvoicePage({ base }: { base: string }) {
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<string>();
  const [due, setDue] = useState<string | undefined>(addDays(now, 30));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineItem[]>(() => [emptyLine()]);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(false);
  const dirty = !saved && (customer !== undefined || notes !== '' || lines.length > 1 || lines.some(({ item }) => item !== ''));
  const errors = Object.fromEntries(
    lines.flatMap(({ id, item, quantity }) =>
      !item ? [[id, 'Choose an item or remove the line']] : Number(quantity) > 0 ? [] : [[id, 'Enter a quantity above zero']],
    ),
  );
  const { state, run } = useAction(
    async () => {
      await wait(1200);
      setSaved(true);
    },
    { holdMs: 800, onDone: () => void navigate(`${base}/1042`) },
  );

  return (
    <div className="mx-auto max-w-4xl px-4 pt-3 pb-16 sm:px-6">
      <UnsavedChanges when={dirty} />
      <Breadcrumb trail={[{ label: 'Invoices', to: base }]} />
      <h1 className="mt-1 text-xl font-semibold tracking-tight">New invoice</h1>
      <form
        noValidate
        className="mt-6 grid gap-8"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);
          if (customer && Object.keys(errors).length === 0) void run();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Customer" error={tried && !customer ? 'Choose a customer' : undefined}>
            {(control) => (
              <Select
                {...control}
                placeholder="Choose a customer"
                options={customers.map((name) => ({ value: name, label: name }))}
                value={customer}
                onChange={setCustomer}
              />
            )}
          </FormField>
          <FormField label="Due date">
            {(control) => <DatePicker {...control} timeZone={zone} min={now} value={due} onChange={setDue} />}
          </FormField>
        </div>
        <LineItems
          lines={lines}
          onChange={setLines}
          catalog={catalog}
          currency="TZS"
          taxRate={VAT}
          taxLabel="VAT"
          format={format}
          errors={tried ? errors : undefined}
        />
        <FormField label="Note to the customer">
          {(control) => <Textarea {...control} maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} />}
        </FormField>
        <div className="flex justify-end gap-2 border-t border-line pt-5">
          <Button asChild>
            <Link to={base}>Cancel</Link>
          </Button>
          <Button type="submit" variant="primary" state={state} loadingText="Saving" successText="Saved">
            Save invoice
          </Button>
        </div>
      </form>
    </div>
  );
}

const history: Activity[] = [
  { id: '1', actor: 'Neema John', action: 'changed this invoice', at: ago(2), changes: [{ field: 'Due date', from: day(addDays(now, 2)), to: day(addDays(now, 12)) }] },
  { id: '2', action: 'sent a reminder to the customer', at: ago(5) },
  { id: '3', actor: 'Juma Bakari', action: 'approved this invoice', at: ago(28), note: 'Price agreed by phone.' },
  { id: '4', actor: 'Asha Mushi', action: 'created this invoice', at: ago(31) },
];
const talk: Comment[] = [
  { id: '1', author: 'Juma Bakari', text: 'The customer asked for delivery before noon.', at: ago(26) },
  { id: '2', author: 'Neema John', text: 'Confirmed with the warehouse.\nThey will call when the truck leaves.', at: ago(3), mine: true },
];
const files: Attachment[] = [
  { id: '1', name: 'Purchase order.pdf', size: 184_320, by: 'Asha Mushi', at: ago(31), href: '#' },
  { id: '2', name: 'Delivery photo.jpg', size: 2_411_724, by: 'Juma Bakari', at: ago(4), href: '#' },
];

export function InvoicePage({ base }: { base: string }) {
  const { number = '1042' } = useParams();
  const [search, setSearch] = useSearchParams();
  const [comments, setComments] = useState(talk);
  const [attached, setAttached] = useState(files);
  const invoice = invoices.find((one) => String(one.number) === number) ?? invoices[0]!;
  const tabs = ['lines', 'activity', 'comments', 'files'];
  const tab = tabs.includes(search.get('tab') ?? '') ? search.get('tab')! : 'lines';

  return (
    <RecordLayout
      trail={[{ label: 'Invoices', to: base }]}
      title={`Invoice ${invoice.number}`}
      status={<StatusText status={invoice.status} />}
      actions={
        <>
          <Button asChild variant="ghost">
            <Link to={`${base}/${invoice.number}/print`}>
              <Printer aria-hidden size={16} strokeWidth={1.75} />
              Print
            </Link>
          </Button>
          <Button asChild>
            <Link to={`${base}/new`}>
              <Pencil aria-hidden size={16} strokeWidth={1.75} />
              Edit
            </Link>
          </Button>
          <ActionButton variant="primary" icon={Send} iconMotion="forward" action={wait} loadingText="Sending" successText="Sent">
            Send
          </ActionButton>
        </>
      }
      facts={[
        { label: 'Total', value: money(totals.total) },
        { label: 'Paid', value: format.money(0) },
        { label: 'Due', value: day(invoice.due) },
        { label: 'Customer', value: invoice.customer },
      ]}
      tab={tab}
      onTabChange={(next) => setSearch({ tab: next }, { replace: true, preventScrollReset: true })}
      tabs={[
        {
          id: 'lines',
          label: 'Lines',
          content: (
            <div className="-mx-4 -mt-6 sm:-mx-6">
              <DataTable
                label="lines"
                rows={sold}
                rowKey={(row) => row.id}
                emptyTitle="No lines"
                columns={[
                  { id: 'item', header: 'Item', cell: (row) => itemName(row.item) },
                  { id: 'quantity', header: 'Quantity', align: 'right', cell: (row) => row.quantity },
                  { id: 'price', header: 'Price', align: 'right', priority: 2, cell: (row) => money(row.price) },
                  { id: 'amount', header: 'Amount', align: 'right', priority: 2, cell: (row) => money(lineTotal(row)) },
                ]}
              />
              <dl className="ml-auto w-full max-w-80 px-4 pt-3 tabular-nums sm:px-6">
                {[
                  ['Subtotal', totals.subtotal],
                  [`VAT ${VAT}%`, totals.tax],
                  ['Total', totals.total],
                ].map(([label, value = '0']) => (
                  <div key={label} className="flex justify-between py-1.5 text-[13px] text-muted last:mt-1 last:border-t last:border-line last:pt-3 last:text-base last:font-semibold last:text-ink">
                    <dt>{label}</dt>
                    <dd>{money(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ),
        },
        { id: 'activity', label: 'Activity', content: <Timeline items={history} format={format} /> },
        {
          id: 'comments',
          label: 'Comments',
          count: comments.length,
          content: (
            <Comments
              me="Neema John"
              items={comments}
              format={format}
              onAdd={async (text) => {
                await wait();
                setComments((all) => [...all, { id: crypto.randomUUID(), author: 'Neema John', text, at: new Date().toISOString(), mine: true }]);
              }}
              onRemove={(comment) => {
                setComments((all) => all.filter(({ id }) => id !== comment.id));
                toast('Comment deleted', {
                  action: { label: 'Undo', onClick: () => setComments((all) => [...all, comment].sort((a, b) => a.at.localeCompare(b.at))) },
                });
              }}
            />
          ),
        },
        {
          id: 'files',
          label: 'Files',
          count: attached.length,
          content: (
            <Attachments
              items={attached}
              format={format}
              accept={['.pdf', '.jpg', '.png', '.csv']}
              upload={async (file, context) => {
                await pretendUpload(file, context);
                setAttached((all) => [
                  { id: crypto.randomUUID(), name: file.name, size: file.size, by: 'Neema John', at: new Date().toISOString(), href: '#' },
                  ...all,
                ]);
              }}
              onRemove={(item) => {
                setAttached((all) => all.filter(({ id }) => id !== item.id));
                toast(`${item.name} deleted`, { action: { label: 'Undo', onClick: () => setAttached((all) => [...all, item]) } });
              }}
            />
          ),
        },
      ]}
      aside={
        <div className="grid gap-8">
          <DetailList
            title="Details"
            items={[
              { label: 'Issued', value: day(addDays(now, -2)) },
              { label: 'Payment terms', value: '30 days' },
              { label: 'Branch', value: 'Dar es Salaam' },
              { label: 'Customer reference', value: undefined },
            ]}
          />
          <section>
            <h2 className="mb-3 font-semibold">People</h2>
            <AvatarStack names={['Asha Mushi', 'Juma Bakari', 'Neema John', 'Rehema Ally', 'Salma Hassan']} max={4} />
          </section>
        </div>
      }
    />
  );
}

export function PrintInvoicePage({ base }: { base: string }) {
  const { number = '1042' } = useParams();
  const invoice = invoices.find((one) => String(one.number) === number) ?? invoices[0]!;
  return (
    <div className="px-4 pt-3 pb-16 sm:px-6">
      <div className="mx-auto mb-5 flex max-w-[210mm] items-center justify-between gap-4 print:hidden">
        <Breadcrumb trail={[{ label: `Invoice ${invoice.number}`, to: `${base}/${invoice.number}` }]} />
        <Button variant="primary" icon={Printer} onClick={() => window.print()}>
          Print or save as PDF
        </Button>
      </div>
      <PrintDocument
        kind="Invoice"
        number={String(invoice.number)}
        logo={<span className="grid size-10 place-items-center rounded-md bg-accent text-lg font-semibold text-accent-ink print:[print-color-adjust:exact]">E</span>}
        from={{ name: 'Euphrase Trading', lines: ['Plot 12, Sample Road', 'Dar es Salaam', 'office@example.com'] }}
        to={{ label: 'Bill to', name: invoice.customer, lines: ['Dar es Salaam'] }}
        facts={[
          { label: 'Issued', value: day(addDays(now, -2)) },
          { label: 'Due', value: day(invoice.due) },
          { label: 'Currency', value: 'TZS' },
        ]}
        lines={sold.map((line) => ({
          id: line.id,
          item: itemName(line.item),
          quantity: line.quantity,
          price: plain(line.price),
          amount: plain(lineTotal(line)),
        }))}
        totals={[
          { label: 'Subtotal', value: money(totals.subtotal) },
          { label: `VAT ${VAT}%`, value: money(totals.tax) },
          { label: 'Total', value: money(totals.total) },
        ]}
        notes={<p>Pay by bank transfer and quote the invoice number.</p>}
        footer="Sample document. Not a real invoice."
      />
    </div>
  );
}

const contracts = [
  { value: 'permanent', label: 'Permanent', hint: 'No end date' },
  { value: 'fixed', label: 'Fixed term', hint: 'Ends on a set date' },
  { value: 'casual', label: 'Casual', hint: 'Paid by the day' },
] as const;

export function NewEmployeePage({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ name: '', phone: '', role: undefined as string | undefined, contract: 'permanent', starts: undefined as string | undefined, salary: '' });
  const [tried, setTried] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const set = (next: Partial<typeof form>) => setForm((all) => ({ ...all, ...next }));
  const errors = {
    name: form.name.trim() ? undefined : 'Enter the full name',
    phone: isPhone(form.phone) ? undefined : 'Enter a full phone number',
    role: form.role ? undefined : 'Choose a role',
    starts: form.starts ? undefined : 'Choose the first day',
    salary: Number(form.salary) > 0 ? undefined : 'Enter the monthly pay',
  };
  const check = (step: string, names: (keyof typeof errors)[]) => () => {
    setTried((all) => ({ ...all, [step]: true }));
    return names.every((name) => !errors[name]);
  };
  const show = (step: string, name: keyof typeof errors) => (tried[step] ? errors[name] : undefined);
  const dirty = !finished && (form.name !== '' || form.phone !== '' || form.role !== undefined);

  return (
    <>
      <PageHeader title="New employee" />
      <UnsavedChanges when={dirty} />
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Wizard
          label="New employee"
          finishText="Add employee"
          loadingText="Adding"
          successText="Added"
          onFinish={async () => {
            await wait(1300);
            setFinished(true);
          }}
          onDone={() => {
            toast.success(`${form.name} added`);
            onDone();
          }}
          steps={[
            {
              id: 'person',
              label: 'Person',
              check: check('person', ['name', 'phone']),
              content: (
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Full name" error={show('person', 'name')}>
                    {(control) => <Input {...control} autoComplete="off" value={form.name} onChange={(event) => set({ name: event.target.value })} />}
                  </FormField>
                  <FormField label="Phone" error={show('person', 'phone')}>
                    {(control) => <PhoneInput {...control} value={form.phone} onChange={(phone) => set({ phone })} />}
                  </FormField>
                </div>
              ),
            },
            {
              id: 'job',
              label: 'Job',
              check: check('job', ['role', 'starts', 'salary']),
              content: (
                <div className="grid gap-5">
                  <RadioGroup label="Contract" look="cards" options={[...contracts]} value={form.contract} onChange={(contract) => set({ contract })} />
                  <div className="grid gap-4 sm:grid-cols-3">
                    <FormField label="Role" error={show('job', 'role')}>
                      {(control) => (
                        <Select
                          {...control}
                          placeholder="Choose a role"
                          options={['Accountant', 'Cashier', 'Driver', 'Sales officer', 'Storekeeper'].map((name) => ({ value: name, label: name }))}
                          value={form.role}
                          onChange={(role) => set({ role })}
                        />
                      )}
                    </FormField>
                    <FormField label="First day" error={show('job', 'starts')}>
                      {(control) => <DatePicker {...control} timeZone={zone} value={form.starts} onChange={(starts) => set({ starts })} />}
                    </FormField>
                    <FormField label="Monthly pay" error={show('job', 'salary')}>
                      {(control) => <MoneyInput {...control} currency="TZS" decimals={0} value={form.salary} onChange={(salary) => set({ salary })} />}
                    </FormField>
                  </div>
                </div>
              ),
            },
            {
              id: 'documents',
              label: 'Documents',
              content: <FileUpload label="Add contract and certificates" accept={['.pdf', '.jpg', '.png']} upload={pretendUpload} />,
            },
            {
              id: 'review',
              label: 'Review',
              content: (
                <DetailList
                  columns={2}
                  items={[
                    { label: 'Full name', value: form.name },
                    { label: 'Phone', value: form.phone },
                    { label: 'Role', value: form.role },
                    { label: 'Contract', value: contracts.find(({ value }) => value === form.contract)?.label },
                    { label: 'First day', value: form.starts && day(form.starts) },
                    { label: 'Monthly pay', value: form.salary && money(form.salary) },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
