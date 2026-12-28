import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { createFormatters } from '@/lib/format';
import { ApprovalQueue, type Approval } from './ApprovalQueue';
import { Board, moveCard } from './Board';
import { EventCalendar, lanes } from './EventCalendar';
import { NotificationCenter } from './NotificationCenter';

const format = createFormatters({ locale: 'en-GB', currency: 'USD', timeZone: 'UTC' });

describe('ApprovalQueue', () => {
  const start: Approval[] = ['Order 1', 'Order 2'].map((title, index) => ({
    id: String(index),
    title,
    requester: 'Asha Mushi',
    at: '2026-12-01T08:00:00Z',
    content: <p>About {title}</p>,
  }));
  const onReject = vi.fn().mockResolvedValue(undefined);

  function Queue() {
    const [items, setItems] = useState(start);
    return (
      <ApprovalQueue
        items={items}
        format={format}
        onApprove={() => Promise.resolve()}
        onReject={onReject}
        onDecided={(item) => setItems((all) => all.filter(({ id }) => id !== item.id))}
      />
    );
  }

  it('opens the next item after a decision', async () => {
    render(<Queue />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Order 2' })).toBeInTheDocument(), { timeout: 3000 });
    expect(screen.queryByText('About Order 1')).toBeNull();
  });

  it('asks why before it rejects', async () => {
    render(<Queue />);
    const reject = () => screen.getAllByRole('button', { name: /^Reject/ }).at(-1)!;
    await userEvent.click(reject());
    const reason = await screen.findByLabelText(/Reason/);
    await userEvent.click(reject());
    expect(onReject).not.toHaveBeenCalled();
    await userEvent.type(reason, 'Too expensive');
    await userEvent.click(reject());
    await waitFor(() => expect(onReject).toHaveBeenCalledWith(start[0], 'Too expensive'));
  });
});

describe('Board', () => {
  const cards = ['a', 'b', 'c'].map((id) => ({ id, column: id === 'c' ? 'done' : 'new' }));

  it('puts a card above another, or at the end', () => {
    expect(moveCard(cards, 'c', 'new', 'b').map(({ id }) => id)).toEqual(['a', 'c', 'b']);
    expect(moveCard(cards, 'a', 'done')).toEqual([cards[1], cards[2], { id: 'a', column: 'done' }]);
    expect(moveCard(cards, 'a', 'new', 'a')).toBe(cards);
  });

  it('moves by menu, without dragging', async () => {
    const onMove = vi.fn();
    render(
      <Board
        label="Tasks"
        columns={[{ id: 'new', label: 'New' }, { id: 'done', label: 'Done' }]}
        cards={cards}
        cardLabel={({ id }) => `Task ${id}`}
        renderCard={({ id }) => id}
        onMove={onMove}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move Task a' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Move to Done' }));
    expect(onMove).toHaveBeenCalledWith(cards[0], 'done', undefined);
    expect(screen.getByRole('status')).toHaveTextContent('Task a moved to Done');
  });
});

describe('EventCalendar', () => {
  const at = (id: string, start: string, end: string) => ({ id, title: id, day: '2026-12-01', start, end });

  it('shares the width only between events that overlap', () => {
    const placed = lanes([at('a', '09:00', '11:00'), at('b', '10:00', '12:00'), at('c', '11:00', '12:00'), at('d', '13:00', '14:00')]);
    expect(placed.map(({ event, lane, of }) => [event.id, lane, of])).toEqual([
      ['a', 0, 2],
      ['b', 1, 2],
      ['c', 0, 2],
      ['d', 0, 1],
    ]);
  });

  it('reports the days it shows', async () => {
    const onRangeChange = vi.fn();
    render(<EventCalendar events={[]} onOpen={vi.fn()} onRangeChange={onRangeChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Week' }));
    const [from, to] = onRangeChange.mock.lastCall as [string, string];
    expect((Date.parse(to) - Date.parse(from)) / 86_400_000).toBe(6);
  });
});

describe('NotificationCenter', () => {
  it('counts unread items and marks them', async () => {
    const onRead = vi.fn();
    const item = (id: string, read: boolean) => ({ id, title: `Note ${id}`, at: '2026-12-01T08:00:00Z', read, to: '/' });
    render(<NotificationCenter items={[item('1', false), item('2', true)]} onRead={onRead} format={format} />, { wrapper: MemoryRouter });
    await userEvent.click(screen.getByRole('button', { name: 'Notifications, 1 unread' }));
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(panel.getByRole('button', { name: 'Unread' }));
    expect(panel.queryByText('Note 2')).toBeNull();
    await userEvent.click(panel.getByRole('button', { name: 'Mark all read' }));
    expect(onRead).toHaveBeenCalledWith(['1']);
  });
});
