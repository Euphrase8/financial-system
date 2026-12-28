import { Banknote, Building2, Check, Landmark, Plus, Send, Smartphone, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { DatePicker, DateRangePicker, DateTimePicker, TimePicker, type DayRange } from '@/components/ui/DatePicker';
import { Avatar, AvatarStack } from '@/components/ui/Avatar';
import { FileUpload } from '@/components/ui/FileUpload';
import { FormField } from '@/components/ui/FormField';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { RadioGroup } from '@/components/ui/Radio';
import { SearchBar } from '@/components/ui/SearchBar';
import { MultiSelect, Select, type Option } from '@/components/ui/Select';
import { SidePanel } from '@/components/ui/SidePanel';
import { SwitchRow } from '@/components/ui/Switch';
import { Tabs } from '@/components/ui/Tabs';
import { Textarea } from '@/components/ui/Textarea';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/lib/cn';
import { pretendUpload } from './RecordPages';

const customers: Option[] = [
  ['Asha Mushi', 'Arusha'],
  ['Baraka Said', 'Dodoma'],
  ['Daudi Peter', 'Mwanza'],
  ['Juma Bakari', 'Dar es Salaam'],
  ['Neema John', 'Mbeya'],
  ['Rehema Ally', 'Tanga'],
  ['Salma Hassan', 'Morogoro'],
  ['Tumaini Joseph', 'Iringa'],
  ['Zawadi Omari', 'Dar es Salaam'],
].map(([label = '', hint]) => ({ value: label, label, hint }));

const accounts: Option[] = [
  { value: 'cash', label: 'Cash on hand', hint: '1010', group: 'Assets', icon: Banknote },
  { value: 'bank', label: 'Main bank account', hint: '1020', group: 'Assets', icon: Landmark },
  { value: 'mobile', label: 'Mobile money', hint: '1030', group: 'Assets', icon: Smartphone },
  { value: 'rent', label: 'Rent', hint: '6010', group: 'Expenses', icon: Building2 },
  { value: 'old', label: 'Closed account', hint: '6099', group: 'Expenses', icon: Building2, disabled: true },
];

const branches: Option[] = ['Arusha', 'Dar es Salaam', 'Dodoma', 'Iringa', 'Mbeya', 'Morogoro', 'Mwanza', 'Tanga'].map((name) => ({
  value: name,
  label: name,
}));

const zone = 'Africa/Dar_es_Salaam';
const wait = (ms = 1300) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line px-4 py-8 sm:px-6 md:grid-cols-[180px_1fr]">
      <h2 className="text-[13px] font-medium text-muted">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const grid = 'grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3';

function Choices() {
  const [delivery, setDelivery] = useState('pickup');
  const [size, setSize] = useState('a4');
  const [on, setOn] = useState(true);
  const [saving, setSaving] = useState(false);
  return (
    <div className="grid gap-7">
      <RadioGroup
        label="Delivery"
        look="cards"
        value={delivery}
        onChange={setDelivery}
        options={[
          { value: 'pickup', label: 'Pick up', hint: 'Ready in two hours' },
          { value: 'courier', label: 'Courier', hint: 'Next working day' },
          { value: 'freight', label: 'Freight', hint: 'For orders above 50 kg' },
        ]}
      />
      <RadioGroup
        label="Paper size"
        look="inline"
        value={size}
        onChange={setSize}
        options={[
          { value: 'a4', label: 'A4' },
          { value: 'a5', label: 'A5' },
          { value: 'roll', label: 'Receipt roll' },
        ]}
      />
      <div className="max-w-md border-t border-line">
        <SwitchRow
          label="Email receipts"
          hint="Saved as soon as you change it"
          checked={on}
          loading={saving}
          onChange={(next) => {
            setOn(next);
            setSaving(true);
            setTimeout(() => setSaving(false), 900);
          }}
        />
      </div>
    </div>
  );
}

function TextMoneyPhone() {
  const [amount, setAmount] = useState('1250000.50');
  const [phone, setPhone] = useState('+255712345678');
  const [text, setText] = useState('');
  return (
    <div className={grid}>
      <FormField label="Amount">
        {(control) => <MoneyInput {...control} currency="TZS" value={amount} onChange={setAmount} />}
      </FormField>
      <div className="lg:col-span-2 lg:max-w-sm">
        <FormField label="Phone">{(control) => <PhoneInput {...control} value={phone} onChange={setPhone} />}</FormField>
      </div>
      <div className="sm:col-span-2 lg:col-span-3">
        <FormField label="Notes">
          {(control) => (
            <Textarea
              {...control}
              maxLength={120}
              placeholder="Grows as you write, and counts near the limit"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          )}
        </FormField>
      </div>
    </div>
  );
}

function Pieces() {
  const [tab, setTab] = useState('people');
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-7">
      <Tabs
        label="Branch"
        value={tab}
        onChange={setTab}
        contentClassName="flex min-h-20 items-center"
        tabs={[
          { id: 'people', label: 'People', count: 6, content: <AvatarStack names={customers.slice(0, 6).map(({ label }) => label)} /> },
          {
            id: 'owner',
            label: 'Owner',
            content: (
              <span className="flex items-center gap-3">
                <Avatar name="Neema John" size="lg" />
                Neema John
              </span>
            ),
          },
          { id: 'notes', label: 'Notes', content: <span className="text-muted">No notes yet</span> },
        ]}
      />
      <div className="flex gap-3">
        <Button onClick={() => setOpen(true)}>Open side panel</Button>
        <Tooltip text="Closes the month for every branch">
          <Button>Hover or focus me</Button>
        </Tooltip>
      </div>
      <SidePanel
        open={open}
        onOpenChange={setOpen}
        title="Branch details"
        footer={
          <Button variant="primary" onClick={() => setOpen(false)}>
            Done
          </Button>
        }
      >
        <Dropdowns stacked />
      </SidePanel>
    </div>
  );
}

function Dropdowns({ stacked = false }: { stacked?: boolean }) {
  const [customer, setCustomer] = useState<string>();
  const [account, setAccount] = useState<string | undefined>('bank');
  const [chosen, setChosen] = useState<string[]>(['Arusha', 'Mwanza']);
  return (
    <div className={stacked ? 'grid gap-5' : grid}>
      <FormField label="Customer">
        {(control) => (
          <Select {...control} clearable placeholder="Choose a customer" options={customers} value={customer} onChange={setCustomer} />
        )}
      </FormField>
      <FormField label="Account">
        {(control) => <Select {...control} options={accounts} value={account} onChange={setAccount} />}
      </FormField>
      <FormField label="Branches">
        {(control) => <MultiSelect {...control} options={branches} value={chosen} onChange={setChosen} />}
      </FormField>
    </div>
  );
}

function Dates() {
  const [due, setDue] = useState<string>();
  const [period, setPeriod] = useState<DayRange>();
  const [starts, setStarts] = useState<string | undefined>('14:30');
  const [visit, setVisit] = useState<string>();
  return (
    <div className={grid}>
      <FormField label="Due date">
        {(control) => <DatePicker {...control} clearable timeZone={zone} value={due} onChange={setDue} />}
      </FormField>
      <FormField label="Period">
        {(control) => <DateRangePicker {...control} clearable timeZone={zone} value={period} onChange={setPeriod} />}
      </FormField>
      <FormField label="Starts at">{(control) => <TimePicker {...control} value={starts} onChange={setStarts} />}</FormField>
      <FormField label="Starts at, 12-hour">
        {(control) => <TimePicker {...control} hour12 step={15} value={starts} onChange={setStarts} />}
      </FormField>
      <FormField label="Appointment">
        {(control) => <DateTimePicker {...control} clearable timeZone={zone} value={visit} onChange={setVisit} />}
      </FormField>
    </div>
  );
}

function Searching({ folding }: { folding: boolean }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const found = customers.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), 1200);
    return () => clearTimeout(timer);
  }, [loading, query]);
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="flex h-14 items-center justify-between gap-4 border-b border-line px-4">
        <span className="shrink-0 font-medium">{folding ? 'Folding' : 'Always open'}</span>
        <SearchBar
          folding={folding}
          label="Search customers"
          value={query}
          loading={loading}
          onSearch={(next) => {
            setQuery(next);
            setLoading(true);
          }}
        />
      </div>
      <ul className={cn('h-[132px] transition-opacity', loading && 'opacity-50')}>
        {found.slice(0, 3).map(({ value, label, hint }) => (
          <li key={value} className="flex h-11 items-center justify-between border-b border-line px-4 last:border-b-0">
            {label}
            <span className="text-muted">{hint}</span>
          </li>
        ))}
        {found.length === 0 && <li className="grid h-full place-items-center text-muted">No matching customers</li>}
      </ul>
    </div>
  );
}

const accents = { blue: '#1d4ed8', green: '#13713a', teal: '#0f766e', orange: '#b93c0b', rose: '#be123c', violet: '#6d28d9', ink: '#18181b' };
const title = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function Choice({ name, options, value, onChange }: { name: string; options: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div role="group" aria-label={name} className="flex gap-5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="h-8 border-b-2 border-transparent text-[13px] text-muted transition-colors hover:text-ink aria-pressed:border-accent aria-pressed:font-medium aria-pressed:text-ink"
        >
          {title(option)}
        </button>
      ))}
    </div>
  );
}

function ButtonStyles() {
  const read = (key: string, fallback: string) => document.documentElement.dataset[key] ?? fallback;
  const [accent, setAccent] = useState(() => read('accent', 'blue'));
  const [style, setStyle] = useState(() => read('buttons', 'solid'));
  const [corners, setCorners] = useState(() => read('corners', 'soft'));
  const apply = (key: string, value: string, set: (value: string) => void) => {
    document.documentElement.dataset[key] = value;
    set(value);
  };
  return (
    <div className="grid gap-6">
      <div role="group" aria-label="Main color" className="flex flex-wrap gap-3">
        {Object.entries(accents).map(([name, color]) => (
          <button
            key={name}
            type="button"
            aria-label={title(name)}
            title={title(name)}
            aria-pressed={name === accent}
            onClick={() => apply('accent', name, setAccent)}
            style={{ background: color }}
            className="grid size-9 place-items-center rounded-full border border-line text-white transition-transform duration-200 ease-out hover:scale-110 active:scale-95"
          >
            <Check aria-hidden size={16} strokeWidth={2.5} className={cn('transition-[opacity,scale]', name !== accent && 'scale-50 opacity-0')} />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-12 gap-y-3">
        <Choice name="Button style" options={['solid', 'soft', 'ink']} value={style} onChange={(value) => apply('buttons', value, setStyle)} />
        <Choice name="Corners" options={['sharp', 'soft', 'round']} value={corners} onChange={(value) => apply('corners', value, setCorners)} />
      </div>
      <div className="flex flex-wrap gap-3">
        <ActionButton variant="primary" icon={Send} iconMotion="forward" action={wait} loadingText="Sending" successText="Sent">
          Send invoice
        </ActionButton>
        <ActionButton variant="positive" icon={Check} iconMotion="grow" action={wait} loadingText="Approving" successText="Approved">
          Approve
        </ActionButton>
        <Button icon={Plus} iconMotion="turn">
          Add line
        </Button>
        <ActionButton variant="destructive" icon={Trash2} iconMotion="tilt" action={wait} loadingText="Deleting" successText="Deleted">
          Delete
        </ActionButton>
      </div>
    </div>
  );
}

export function InputsPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-screen-lg pb-24">
      <PageHeader
        title="Inputs and colors"
        actions={
          <Button asChild variant="ghost">
            <Link to="/">All designs</Link>
          </Button>
        }
      />
      <Row title="Text, money and phone">
        <TextMoneyPhone />
      </Row>
      <Row title="Choices">
        <Choices />
      </Row>
      <Row title="Dropdowns">
        <Dropdowns />
      </Row>
      <Row title="Dates and times">
        <Dates />
      </Row>
      <Row title="Search">
        <div className="grid gap-4 lg:grid-cols-2">
          <Searching folding />
          <Searching folding={false} />
        </div>
      </Row>
      <Row title="Files">
        <FileUpload label="Add receipts" accept={['.pdf', '.jpg', '.png']} upload={pretendUpload} />
      </Row>
      <Row title="Everyday pieces">
        <Pieces />
      </Row>
      <Row title="Button colors">
        <ButtonStyles />
      </Row>
    </main>
  );
}
