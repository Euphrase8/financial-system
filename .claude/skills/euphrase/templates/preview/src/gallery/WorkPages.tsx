import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DetailList } from '@/components/record/RecordLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { ApprovalQueue, type Approval } from '@/components/work/ApprovalQueue';
import { Board, moveCard, type BoardCard, type BoardColumn } from '@/components/work/Board';
import { EventCalendar, type CalendarEvent } from '@/components/work/EventCalendar';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { DatePicker, TimePicker } from '@/components/ui/DatePicker';
import { Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/FormField';
import { SidePanel } from '@/components/ui/SidePanel';
import { addDays, addMonths, formatDay, monthStart, today, weekStart } from '@/lib/dates';
import { createFormatters } from '@/lib/format';

const zone = 'Africa/Dar_es_Salaam';
const format = createFormatters({ locale: 'en-GB', currency: 'TZS', timeZone: zone });
const wait = (ms = 900) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

const waiting = (
  [
    ['Purchase order 208', 'Juma Bakari', 3, 4_850_000, 'Office chairs, 12 pieces', 'Furniture', 6_000_000],
    ['Leave request', 'Asha Mushi', 20, undefined, '21 to 28 December, 6 working days', 'Annual leave', undefined],
    ['Expense claim 57', 'Salma Hassan', 27, 312_500, 'Fuel and parking for client visits', 'Transport', 900_000],
    ['Discount on quote 311', 'Baraka Said', 50, 1_200_000, '10% for a first order above the limit', 'Sales', undefined],
  ] as const
).map(([title, requester, hours, amount, what, category, left], index): Approval => ({
  id: String(index),
  title,
  requester,
  at: hoursAgo(hours),
  value: amount && format.compactMoney(amount),
  content: (
    <DetailList
      items={[
        { label: 'For', value: what },
        { label: 'Category', value: category },
        ...(amount ? [{ label: 'Amount', value: format.money(amount) }] : []),
        ...(left ? [{ label: 'Budget left this month', value: format.money(left) }] : []),
      ]}
    />
  ),
}));

export function ApprovalsPage() {
  const [items, setItems] = useState(waiting);
  return (
    <>
      <PageHeader
        title="Approvals"
        actions={items.length === 0 ? <Button onClick={() => setItems(waiting)}>Start again</Button> : undefined}
      />
      <ApprovalQueue
        items={items}
        format={format}
        onApprove={() => wait()}
        onReject={() => wait()}
        onDecided={(item) => setItems((all) => all.filter(({ id }) => id !== item.id))}
      />
    </>
  );
}

interface Task extends BoardCard {
  title: string;
  who: string;
  due: string;
}

const stages: BoardColumn[] = [
  { id: 'new', label: 'New' },
  { id: 'doing', label: 'In progress', limit: 3 },
  { id: 'check', label: 'Under review' },
  { id: 'done', label: 'Completed' },
];
const now = today(zone);
const tasks = (
  [
    ['Replace printer in reception', 'Juma Bakari', 2, 'new'],
    ['Renew vehicle insurance', 'Rehema Ally', 5, 'new'],
    ['Order packaging for January', 'Asha Mushi', 8, 'new'],
    ['Count stock at the Arusha branch', 'Daudi Peter', 1, 'doing'],
    ['Set up the new cashier', 'Salma Hassan', 0, 'doing'],
    ['Repair the cold room door', 'Baraka Said', 3, 'check'],
    ['Pay the December rent', 'Rehema Ally', -2, 'done'],
  ] as const
).map(([title, who, days, column], index): Task => ({ id: String(index), title, who, due: addDays(now, days), column }));

export function BoardPage() {
  const [cards, setCards] = useState(tasks);
  return (
    <>
      <PageHeader title="Tasks" />
      <Board
        label="Tasks by stage"
        columns={stages}
        cards={cards}
        cardLabel={({ title }) => title}
        onMove={(card, column, before) => setCards((all) => moveCard(all, card.id, column, before))}
        renderCard={(card) => (
          <>
            <p className="leading-5 font-medium">{card.title}</p>
            <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
              <Avatar name={card.who} size="sm" labelled />
              {formatDay(card.due, 'en-GB', { day: 'numeric', month: 'short' })}
            </p>
          </>
        )}
      />
    </>
  );
}

const week = weekStart(now);
const month = monthStart(now);
const planned: CalendarEvent[] = [
  { id: '1', title: 'Management meeting', day: week, start: '09:00', end: '10:30', kind: 1 },
  { id: '2', title: 'Stock count', day: addDays(week, 1), start: '08:00', end: '12:00', kind: 2 },
  { id: '3', title: 'Supplier call', day: addDays(week, 1), start: '10:00', end: '11:00', kind: 1 },
  { id: '4', title: 'Salary payments', day: addDays(week, 3), kind: 3 },
  { id: '5', title: 'Client visit', day: addDays(week, 3), start: '13:00', end: '15:00', kind: 1 },
  { id: '6', title: 'Staff training', day: addDays(week, 4), start: '14:00', end: '16:30', kind: 4 },
  { id: '7', title: 'Interview', day: addDays(week, 4), start: '11:00', end: '11:45', kind: 1 },
  { id: '8', title: 'Budget review', day: addDays(week, 4), start: '09:00', end: '10:00', kind: 3 },
  { id: '9', title: 'Delivery from Arusha', day: addDays(week, 4), start: '16:00', end: '17:00', kind: 2 },
  { id: '10', title: 'VAT return due', day: addDays(month, 19), kind: 3 },
  { id: '11', title: 'Rent due', day: addMonths(month, 1), kind: 3 },
  { id: '12', title: 'Branch visit', day: addDays(month, 8), start: '10:00', end: '13:00', kind: 1 },
  { id: '13', title: 'Safety drill', day: addDays(month, 3), start: '15:00', end: '15:30', kind: 4 },
];

export function CalendarPage() {
  const [events, setEvents] = useState(planned);
  const [open, setOpen] = useState<CalendarEvent>();
  const [showing, setShowing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ title: '', day: now, start: '09:00' });
  const [tried, setTried] = useState(false);
  const add = (day = now) => {
    setDraft({ title: '', day, start: '09:00' });
    setTried(false);
    setAdding(true);
  };
  return (
    <>
      <PageHeader
        title="Calendar"
        actions={
          <Button variant="primary" icon={Plus} iconMotion="turn" onClick={() => add()}>
            Add event
          </Button>
        }
      />
      <EventCalendar
        events={events}
        timeZone={zone}
        onAdd={add}
        onOpen={(event) => {
          setOpen(event);
          setShowing(true);
        }}
      />
      <SidePanel
        open={showing}
        onOpenChange={setShowing}
        title={open?.title ?? ''}
        footer={
          <Button
            variant="danger"
            onClick={() => {
              setEvents((all) => all.filter(({ id }) => id !== open?.id));
              setShowing(false);
            }}
          >
            Delete event
          </Button>
        }
      >
        {open && (
          <DetailList
            items={[
              { label: 'Day', value: formatDay(open.day, 'en-GB', { dateStyle: 'full' }) },
              { label: 'Time', value: open.start ? `${open.start}${open.end ? ` to ${open.end}` : ''}` : 'All day' },
            ]}
          />
        )}
      </SidePanel>
      <Dialog open={adding} onOpenChange={setAdding} title="Add event">
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setTried(true);
            if (!draft.title.trim()) return;
            setEvents((all) => [...all, { id: crypto.randomUUID(), ...draft, kind: 1 }]);
            setAdding(false);
          }}
        >
          <FormField label="Title" error={tried && !draft.title.trim() ? 'Enter a title' : undefined}>
            {(control) => <Input {...control} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />}
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Day">
              {(control) => <DatePicker {...control} timeZone={zone} value={draft.day} onChange={(day) => day && setDraft({ ...draft, day })} />}
            </FormField>
            <FormField label="Starts">
              {(control) => <TimePicker {...control} value={draft.start} onChange={(start) => start && setDraft({ ...draft, start })} />}
            </FormField>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button onClick={() => setAdding(false)}>Cancel</Button>
            <Button type="submit" variant="primary">
              Add event
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
