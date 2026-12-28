import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { FileUpload } from '@/components/ui/FileUpload';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { createFormatters } from '@/lib/format';
import { documentTotals, lineTotal } from '@/lib/money';
import { emptyLine, LineItems } from './LineItems';
import { UnsavedChanges } from './UnsavedChanges';
import { Wizard } from './Wizard';

const format = createFormatters({ locale: 'en-GB', currency: 'USD', timeZone: 'UTC' });

describe('money', () => {
  it('adds without floating point errors', () => {
    expect(documentTotals([{ quantity: '1', price: '0.1' }, { quantity: '1', price: '0.2' }]).total).toBe('0.30');
    expect(lineTotal({ quantity: '12.5', price: '3450.50' })).toBe('43131.25');
    expect(documentTotals([{ quantity: '3', price: '33.33' }], 18)).toEqual({ subtotal: '99.99', tax: '18.00', total: '117.99' });
    expect(lineTotal({ quantity: '1', price: '90071992547409931.00' })).toBe('90071992547409931.00');
  });

  it('groups digits while the value stays plain', async () => {
    const onChange = vi.fn();
    function Field() {
      const [value, setValue] = useState('');
      return (
        <MoneyInput
          aria-label="Amount"
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      );
    }
    render(<Field />);
    await userEvent.type(screen.getByLabelText('Amount'), '1234567.5');
    expect(screen.getByLabelText('Amount')).toHaveValue('1,234,567.5');
    expect(onChange).toHaveBeenLastCalledWith('1234567.5');
  });
});

describe('PhoneInput', () => {
  function Field() {
    const [value, setValue] = useState('');
    return (
      <>
        <PhoneInput aria-label="Phone" value={value} onChange={setValue} />
        <output>{value}</output>
      </>
    );
  }

  it('drops the leading zero', async () => {
    render(<Field />);
    await userEvent.type(screen.getByLabelText('Phone'), '0712345678');
    expect(screen.getByRole('status')).toHaveTextContent('+255712345678');
  });

  it('takes the country from a pasted number', async () => {
    render(<Field />);
    await userEvent.click(screen.getByLabelText('Phone'));
    await userEvent.paste('+254 712 345 678');
    expect(screen.getByRole('status')).toHaveTextContent('+254712345678');
  });
});

describe('FileUpload', () => {
  it('refuses wrong files, sends the rest, and offers another try', async () => {
    const upload = vi.fn().mockRejectedValueOnce(new Error('Connection lost')).mockResolvedValue(undefined);
    const { container } = render(<FileUpload label="Add files" accept={['.pdf']} upload={upload} />);
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['a'], 'a.pdf'), new File(['b'], 'b.exe')] } });

    await userEvent.click(await screen.findByRole('button', { name: 'Try a.pdf again' }));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(2));
    expect(upload.mock.calls.every(([file]) => (file as File).name === 'a.pdf')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Try b.exe again' })).toBeNull();
  });
});

describe('LineItems', () => {
  it('names the line a problem belongs to and removes lines', async () => {
    const first = { ...emptyLine(), item: 'Chair', quantity: '2', price: '10.00' };
    const second = { ...emptyLine(), item: '' };
    function Lines() {
      const [lines, setLines] = useState([first, second]);
      return (
        <LineItems lines={lines} onChange={setLines} currency="USD" taxRate={10} format={format} errors={{ [second.id]: 'Choose an item' }} />
      );
    }
    render(<Lines />);
    expect(screen.getByText('Choose an item')).toBeVisible();
    expect(screen.getByText(format.money(22))).toBeVisible();
    await userEvent.click(screen.getAllByRole('button', { name: /^Remove/ })[1]!);
    await waitFor(() => expect(screen.queryByText('Choose an item')).toBeNull());
  });
});

describe('Wizard', () => {
  it('holds a step until its check passes and keeps answers when going back', async () => {
    const onFinish = vi.fn().mockResolvedValue(undefined);
    function Form() {
      const [name, setName] = useState('');
      return (
        <Wizard
          label="New employee"
          finishText="Add"
          loadingText="Adding"
          successText="Added"
          onFinish={onFinish}
          steps={[
            { id: 'a', label: 'Person', check: () => name !== '', content: <input aria-label="Name" aria-invalid={name === ''} value={name} onChange={(e) => setName(e.target.value)} /> },
            { id: 'b', label: 'Review', content: <p>Check {name}</p> },
          ]}
        />
      );
    }
    render(<Form />);
    const next = () => screen.getByRole('button', { name: /continue|next/i });
    await userEvent.click(next());
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveFocus());
    await userEvent.type(screen.getByLabelText('Name'), 'Asha');
    await userEvent.click(next());
    expect(await screen.findByText('Check Asha')).toBeVisible();
    expect(onFinish).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /^Back/ }));
    expect(await screen.findByLabelText('Name')).toHaveValue('Asha');
  });
});

describe('UnsavedChanges', () => {
  it('asks before leaving and stays by default', async () => {
    const router = createMemoryRouter([
      { path: '/', element: <><UnsavedChanges when /><Link to="/away">Leave</Link></> },
      { path: '/away', element: <p>Away</p> },
    ]);
    render(<RouterProvider router={router} />);
    await userEvent.click(screen.getByText('Leave'));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(router.state.location.pathname).toBe('/');
    await userEvent.click(screen.getByText('Leave'));
    const keep = await screen.findByRole('button', { name: 'Keep editing' });
    const leave = screen.getAllByRole('button').find((button) => button !== keep && /leave|discard/i.test(button.textContent ?? ''));
    await userEvent.click(leave!);
    expect(await screen.findByText('Away')).toBeVisible();
  });
});
