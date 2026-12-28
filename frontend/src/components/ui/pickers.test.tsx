import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { addMonths, monthEnd, monthWeeks, today, weekStart } from '@/lib/dates';
import { DatePicker, DateRangePicker, TimePicker, type DayRange } from './DatePicker';
import { FormField } from './FormField';
import { SearchBar } from './SearchBar';
import { MultiSelect, Select, type Option } from './Select';
import { formatTime } from './TimeColumns';

const cities: Option[] = ['Arusha', 'Dar es Salaam', 'Dodoma', 'Iringa', 'Mbeya', 'Morogoro', 'Mwanza', 'São Tomé'].map(
  (label) => ({ value: label.toLowerCase(), label }),
);

describe('dates', () => {
  it('keeps month lengths right', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-02-29', -12)).toBe('2027-02-28');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
  });

  it('starts weeks on the chosen day and always shows six', () => {
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-20', 0)).toBe('2026-12-20');
    expect(monthWeeks('2027-02-01')).toHaveLength(6);
  });

  it('uses the business time zone for today', () => {
    vi.useFakeTimers({ now: new Date('2026-12-19T22:30:00Z') });
    expect(today('Africa/Dar_es_Salaam')).toBe('2026-12-20');
    expect(today('UTC')).toBe('2026-12-19');
    vi.useRealTimers();
  });

  it('shows midnight and noon correctly on a 12-hour clock', () => {
    expect(formatTime('00:05', true)).toBe('12:05 AM');
    expect(formatTime('12:00', true)).toBe('12:00 PM');
  });
});

function City({ onChange }: { onChange: (value?: string) => void }) {
  const [value, setValue] = useState<string>();
  return (
    <FormField label="City">
      {(control) => (
        <Select
          {...control}
          clearable
          options={cities}
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      )}
    </FormField>
  );
}

describe('Select', () => {
  it('searches without accents and chooses with the keyboard', async () => {
    const onChange = vi.fn();
    render(<City onChange={onChange} />);
    const field = screen.getByRole('combobox', { name: 'City' });
    await userEvent.click(field);
    const search = await screen.findByPlaceholderText('Search');
    expect(search).toHaveFocus();
    await userEvent.type(search, 'sao{Enter}');
    expect(onChange).toHaveBeenCalledWith('são tomé');
    await waitFor(() => expect(screen.queryByPlaceholderText('Search')).not.toBeInTheDocument());
    expect(field).toHaveTextContent('São Tomé');
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it('says when nothing matches', async () => {
    render(<City onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'City' }));
    await userEvent.type(await screen.findByPlaceholderText('Search'), 'zzz{Enter}');
    expect(screen.getByText('No matches')).toBeInTheDocument();
  });

  it('skips unavailable options in a short list', async () => {
    const onChange = vi.fn();
    const options = [
      { value: 'a', label: 'One' },
      { value: 'b', label: 'Two', disabled: true },
      { value: 'c', label: 'Three' },
    ];
    render(<Select aria-label="Number" options={options} value="a" onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Number' }));
    expect(await screen.findByRole('listbox')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('keeps the list open while choosing several', async () => {
    const onChange = vi.fn();
    render(<MultiSelect aria-label="Cities" options={cities} value={['arusha']} onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Cities' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Dodoma' }));
    expect(onChange).toHaveBeenCalledWith(['arusha', 'dodoma']);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });
});

describe('date and time', () => {
  it('moves by day and month with the keyboard', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Due" value="2026-12-31" onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Due' }));
    expect(await screen.findByRole('button', { name: /31 December 2026/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{PageDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith('2027-02-01');
  });

  it('does not choose a day outside the limits', async () => {
    const onChange = vi.fn();
    render(<DatePicker aria-label="Due" value="2026-12-10" min="2026-12-05" onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Due' }));
    await userEvent.click(await screen.findByRole('button', { name: /\b4 December 2026/ }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('orders a range chosen backward', async () => {
    const onChange = vi.fn();
    const value: DayRange = { from: '2026-11-02', to: '2026-11-03' };
    render(<DateRangePicker aria-label="Period" value={value} onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Period' }));
    await userEvent.click(await screen.findByRole('button', { name: /\b20 November 2026/ }));
    await userEvent.click(screen.getByRole('button', { name: /\b5 November 2026/ }));
    expect(onChange).toHaveBeenCalledWith({ from: '2026-11-05', to: '2026-11-20' });
  });

  it('changes the hour and keeps the minutes', async () => {
    const onChange = vi.fn();
    render(<TimePicker aria-label="Starts" value="14:07" onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Starts' }));
    expect(await screen.findByRole('listbox', { name: 'Hour' })).toHaveFocus();
    expect(within(screen.getByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '07' })).toBeInTheDocument();
    await userEvent.keyboard('{ArrowDown}');
    expect(onChange).toHaveBeenCalledWith('15:07');
  });

  it('keeps the seconds when they matter', async () => {
    const onChange = vi.fn();
    render(<TimePicker aria-label="Clock in" seconds step={1} value="08:07:31" onChange={onChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Clock in' }));
    await userEvent.click(within(await screen.findByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '09' }));
    expect(onChange).toHaveBeenCalledWith('08:09:31');
  });
});

describe('SearchBar', () => {
  it('unfolds, searches after a pause and folds again', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<SearchBar folding label="Search orders" value="" onSearch={onSearch} />);
    await user.click(screen.getByRole('button', { name: 'Search orders' }));
    const input = screen.getByRole('textbox', { name: 'Search orders' });
    expect(input).toHaveFocus();
    await user.type(input, 'asha');
    expect(onSearch).not.toHaveBeenCalled();
    await waitFor(() => expect(onSearch).toHaveBeenCalledExactlyOnceWith('asha'));
    await user.keyboard('{Escape}{Escape}');
    expect(screen.getByRole('button', { name: 'Search orders' })).toHaveFocus();
  });
});
