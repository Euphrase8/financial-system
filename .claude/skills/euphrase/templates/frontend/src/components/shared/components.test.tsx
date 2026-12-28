import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type FormEvent } from 'react';
import { ActionButton } from '@/components/ui/ActionButton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, Dialog } from '@/components/ui/Dialog';
import { FormField, Input } from '@/components/ui/FormField';
import { DataTable, type Column } from './DataTable';
import { PermissionGate, PermissionProvider } from './PermissionGate';
import { StatusText } from './StatusText';

interface Row {
  id: string;
  name: string;
}

const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', cell: (row) => row.name, sortable: true },
];
const base = { label: 'people', columns, rowKey: (row: Row) => row.id, emptyTitle: 'No people yet' };

describe('StatusText', () => {
  it('uses colored text with no container styling', () => {
    render(<StatusText status="under_review" />);
    const status = screen.getByText('Under review');
    expect(status).toHaveClass('text-warning');
    expect(status.className).not.toMatch(/bg-|border|rounded/);
  });

  it('falls back to neutral for an unknown status', () => {
    render(<StatusText status="something else" />);
    expect(screen.getByText('Something else')).toHaveClass('text-neutral');
  });
});

describe('DataTable', () => {
  it('announces loading, then empty', () => {
    const { rerender } = render(<DataTable {...base} rows={undefined} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading people');
    rerender(<DataTable {...base} rows={[]} />);
    expect(screen.getByText('No people yet')).toBeInTheDocument();
  });

  it('retries after an error', async () => {
    const onRetry = vi.fn();
    render(<DataTable {...base} rows={undefined} error="Failed" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('toggles server sort and exposes its direction', async () => {
    const onSortChange = vi.fn();
    render(
      <DataTable {...base} rows={[{ id: '1', name: 'Asha' }]} sort="name" onSortChange={onSortChange} />,
    );
    expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(onSortChange).toHaveBeenCalledWith('-name');
  });
});

describe('DataTable selection', () => {
  const rows = [
    { id: '1', name: 'Asha' },
    { id: '2', name: 'Juma' },
  ];

  function Example({ busyRows }: { busyRows?: Set<string> }) {
    const [selected, setSelected] = useState(new Set(['9']));
    return (
      <>
        <DataTable
          {...base}
          rows={rows}
          busyRows={busyRows}
          selection={{ selected, onChange: setSelected, labelFor: (row) => row.name }}
        />
        <output>{[...selected].sort().join(',')}</output>
      </>
    );
  }

  it('selects one, shows a mixed header, then the page, keeping other pages', async () => {
    render(<Example />);
    const all = screen.getByRole('checkbox', { name: 'Select all on this page' });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Asha' }));
    expect(all).toBePartiallyChecked();
    await userEvent.click(all);
    expect(all).toBeChecked();
    expect(document.querySelector('output')).toHaveTextContent('1,2,9');
    await userEvent.click(all);
    expect(document.querySelector('output')).toHaveTextContent('9');
  });

  it('locks a row while its action runs', () => {
    render(<Example busyRows={new Set(['1'])} />);
    expect(screen.getByRole('checkbox', { name: 'Select Asha' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Select Juma' })).toBeEnabled();
  });
});

describe('action buttons', () => {
  it('goes from label to loading to done, runs once and keeps focus', async () => {
    let finish: () => void = () => {};
    const action = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(
      <ActionButton action={action} loadingText="Saving" successText="Saved" holdMs={50}>
        Save
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toHaveFocus();
    await userEvent.click(button);
    await userEvent.keyboard('{Enter}');
    expect(action).toHaveBeenCalledOnce();
    finish();
    expect(await screen.findByRole('button', { name: 'Saved' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('shows a failure, reports it and can be tried again', async () => {
    const onError = vi.fn();
    const action = vi.fn().mockRejectedValue(new Error('Offline'));
    render(
      <ActionButton action={action} errorText="Not saved" onError={onError} holdMs={50}>
        Save
      </ActionButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'Not saved' })).toBeInTheDocument();
    expect(onError).toHaveBeenCalledOnce();
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('does not submit a form twice, by click or by Enter', async () => {
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Name" />
        <Button type="submit" loading>
          Save
        </Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.type(screen.getByLabelText('Name'), 'A{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('starts a dialog form in its first field', async () => {
    render(
      <Dialog open onOpenChange={vi.fn()} title="Add order">
        <input aria-label="Customer" />
      </Dialog>,
    );
    await waitFor(() => expect(screen.getByLabelText('Customer')).toHaveFocus());
  });

  it('keeps a confirmation open with the reason when it fails', async () => {
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete order 1042?"
        confirmText="Delete order"
        loadingText="Deleting"
        successText="Deleted"
        onConfirm={() => Promise.reject(new Error('This order is locked.'))}
      >
        It cannot be restored.
      </ConfirmDialog>,
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Delete order' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This order is locked.');
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('controls', () => {
  it('blocks repeated clicks while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('links a field to its error', () => {
    render(
      <FormField label="Email" error="Enter a valid email">
        {(control) => <Input {...control} />}
      </FormField>,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Enter a valid email');
  });

  it('hides content without permission by default', () => {
    render(<PermissionGate permission="users:edit">Edit</PermissionGate>);
    expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    render(
      <PermissionProvider value={new Set(['users:edit'])}>
        <PermissionGate permission="users:edit">Edit</PermissionGate>
      </PermissionProvider>,
    );
    expect(screen.getByText('Edit')).toBeInTheDocument();
  });
});
