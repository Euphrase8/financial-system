import { fromMinor, moneyText, toMinor } from './money';

test.each([
  ['15000', 1_500_000],
  ['15000.5', 1_500_050],
  ['0.07', 7],
  ['', 0],
  ['10000000000000', 1_000_000_000_000_000],
])('reads %s exactly', (text, minor) => {
  expect(toMinor(text)).toBe(minor);
});

test('writes amounts back for typing', () => {
  expect(fromMinor(1_500_000)).toBe('15000');
  expect(fromMinor(1_500_050)).toBe('15000.50');
});

test('shows decimals only when there are cents, and always a sign', () => {
  expect(moneyText(125_000_000, { currency: 'TZS' })).toBe('TZS 1,250,000');
  expect(moneyText(-1_050, { currency: 'TZS' })).toBe('\u2212TZS 10.50');
  expect(moneyText(500, { signed: true })).toBe('+5');
  expect(moneyText(0, { signed: true })).toBe('0');
});
