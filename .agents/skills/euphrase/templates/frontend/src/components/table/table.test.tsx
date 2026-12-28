import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { parseCsv, toCsv } from '@/lib/csv';
import { allColumns, visible } from './ColumnChooser';
import { ActiveFilters, FilterPanel, type FilterField, type Filters } from './Filters';
import { ImportDialog, matchColumns, type ImportField } from './ImportDialog';
import { SavedViews, type SavedView } from './SavedViews';

describe('csv', () => {
  it('reads quotes, line breaks, other separators and the byte order mark', () => {
    expect(parseCsv('\uFEFFName;Note\r\n"Mushi; Asha";"Said ""hi""\nthere"\r\n\r\n')).toEqual([
      ['Name', 'Note'],
      ['Mushi; Asha', 'Said "hi"\nthere'],
    ]);
  });

  it('keeps spreadsheets from running text as a formula', () => {
    expect(toCsv([['=1+1', '-5', '+255700', '@x']])).toBe(`"'=1+1","-5","'+255700","'@x"`);
  });
});

describe('columns', () => {
  const columns = ['name', 'status', 'total'].map((id) => ({ id, header: id, cell: () => id }));
  const ids = (layout = allColumns) => visible(columns, layout).map(({ id }) => id);

  it('keeps the first column whatever was saved', () => {
    expect(ids({ order: ['total', 'status'], hidden: ['name'] })).toEqual(['name', 'total', 'status']);
    expect(ids({ order: ['total'], hidden: [] })).toEqual(['name', 'total', 'status']);
    expect(ids({ order: [], hidden: ['status'] })).toEqual(['name', 'total']);
  });
});

describe('filters', () => {
  const fields: FilterField[] = [{ id: 'amount', label: 'Amount', kind: 'amount' }];

  it('changes nothing until applied, and refuses a swapped range', async () => {
    const onChange = vi.fn();
    render(<FilterPanel fields={fields} value={{}} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    await userEvent.type(await screen.findByLabelText('Amount, lowest'), '50');
    await userEvent.type(screen.getByLabelText('Amount, highest'), '20');
    await userEvent.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Amount, highest'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Show results' }));
    expect(onChange).toHaveBeenCalledWith({ amount: { min: '50', max: '200' } });
  });

  it('removes one filter at a time', async () => {
    const onChange = vi.fn();
    const value: Filters = { amount: { min: '50', max: '' } };
    render(<ActiveFilters fields={fields} value={value} onChange={onChange} />);
    expect(screen.getByText('from 50')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter Amount' }));
    expect(onChange).toHaveBeenCalledWith({});
  });
});

describe('SavedViews', () => {
  it('saves what is shown under a free name', async () => {
    function Page() {
      const [views, setViews] = useState<SavedView<string>[]>([{ id: '1', name: 'Overdue', state: 'overdue' }]);
      const [openId, setOpenId] = useState<string>();
      return (
        <SavedViews allLabel="All" views={views} onViewsChange={setViews} state="mine" initial="" openId={openId} onOpen={(view) => setOpenId(view?.id)} />
      );
    }
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: /^All/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Save as a new view' }));
    await userEvent.type(await screen.findByLabelText('Name'), 'overdue');
    await userEvent.click(screen.getByRole('button', { name: 'Save view' }));
    expect(screen.getByText('Another view has this name')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Name'), ' mine');
    await userEvent.click(screen.getByRole('button', { name: 'Save view' }));
    expect(await screen.findByRole('button', { name: 'overdue mine' })).toBeInTheDocument();
  });
});

describe('ImportDialog', () => {
  const fields: ImportField[] = [
    { id: 'name', label: 'Customer', required: true, also: ['Client name'], example: 'Asha' },
    { id: 'amount', label: 'Amount', example: '10', check: (value) => (Number(value) > 0 ? undefined : 'Not an amount') },
  ];
  const choose = (text: string) => {
    const file = new File([text], 'list.csv');
    // jsdom has no File.text.
    file.text = () => Promise.resolve(text);
    fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [file] } });
  };

  it('finds columns under other names', () => {
    expect(matchColumns(fields, ['Total', 'client_name'])).toEqual({ name: '1', amount: undefined });
  });

  it('imports good rows and leaves bad ones out', async () => {
    const onImport = vi.fn().mockResolvedValue(undefined);
    render(<ImportDialog open onOpenChange={vi.fn()} what="customers" fields={fields} onImport={onImport} />);
    choose('Client name,Amount\nAsha,10\n,5\nJuma,abc\nNeema,');
    expect(await screen.findByText('Customer is missing')).toBeInTheDocument();
    expect(screen.getByText('Row 4')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Import 2 rows' }));
    expect(await screen.findByText('2 customers imported')).toBeInTheDocument();
    expect(onImport).toHaveBeenCalledWith([
      { name: 'Asha', amount: '10' },
      { name: 'Neema', amount: '' },
    ]);
  });

  it('continues after a lost connection without sending rows twice', async () => {
    const onImport = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Lost.')).mockResolvedValue(undefined);
    render(<ImportDialog open onOpenChange={vi.fn()} what="customers" fields={fields} onImport={onImport} />);
    choose(`Customer\n${Array.from({ length: 60 }, (_, index) => `Person ${index}`).join('\n')}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Import 60 rows' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen.getByText('60 customers imported')).toBeInTheDocument());
    expect(onImport.mock.calls.map(([rows]) => (rows as unknown[]).length)).toEqual([50, 10, 10]);
  });
});
