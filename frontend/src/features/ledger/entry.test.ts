import { beforeOpening, belowZero, checkDraft, newDraft, recent, toBody, transferPreview, withDefaults } from './entry';
import { account, entry } from './fixtures';
import { dayOf, momentFor } from './moments';

const zone = 'Africa/Dar_es_Salaam';
const crdb = account({ id: 'crdb', name: 'CRDB', balance: 5_000_000 });
const mpesa = account({ id: 'mpesa', name: 'M-Pesa', balance: 0 });

test('a transfer shows what each account gains and loses', () => {
  const draft = newDraft(zone, { type: 'transfer', amount: '100000', fee: '500', account: 'crdb', toAccount: 'mpesa' });
  expect(transferPreview(draft, [crdb, mpesa])).toBe('CRDB −100,500, M-Pesa +100,000, fee 500');
  expect(transferPreview({ ...draft, fee: '' }, [crdb, mpesa])).toBe('CRDB −100,000, M-Pesa +100,000');
});

test('amounts are sent as whole minor units and unused fields stay out', () => {
  const body = toBody(newDraft(zone, { amount: '15000', fee: '250.50', account: 'crdb', toAccount: 'mpesa', category: 'food' }), zone);
  expect(body).toMatchObject({ amount: 1_500_000, fee: 25_050, category_id: 'food' });
  expect(body).not.toHaveProperty('to_account_id');
});

test('an earlier day means noon there, and an untouched day keeps its moment', () => {
  expect(momentFor('2026-01-05', zone)).toBe('2026-01-05T09:00:00.000Z');
  expect(dayOf('2026-01-05T22:30:00Z', zone)).toBe('2026-01-06');
  const draft = newDraft(zone, { moment: '2026-01-05T22:30:00Z', amount: '1' });
  expect(draft.day).toBe('2026-01-06');
  expect(toBody(draft, zone).occurred_at).toBe('2026-01-05T22:30:00Z');
  expect(toBody({ ...draft, day: '2026-01-04' }, zone).occurred_at).toBe('2026-01-04T09:00:00.000Z');
});

test('the last choice comes back, unless it is gone', () => {
  const last = { expense: { account: 'mpesa', category: 'food' }, transfer: { account: 'crdb', toAccount: 'crdb' } };
  expect(withDefaults(newDraft(zone), last, [crdb, mpesa], ['food'])).toMatchObject({ account: 'mpesa', category: 'food' });
  expect(withDefaults(newDraft(zone), last, [crdb], [])).toMatchObject({ account: 'crdb', category: undefined });
  expect(withDefaults(newDraft(zone, { type: 'transfer' }), last, [crdb, mpesa], [])).toMatchObject({ account: 'crdb', toAccount: 'mpesa' });
});

test('an incomplete entry names each missing part', () => {
  expect(checkDraft(newDraft(zone))).toEqual({ amount: 'Type the amount', account_id: 'Choose an account', category_id: 'Choose a category' });
  expect(checkDraft(newDraft(zone, { type: 'transfer', amount: '1', account: 'crdb', toAccount: 'crdb' }))).toEqual({
    to_account_id: 'Choose two different accounts',
  });
});

test('spending more than the balance is noticed, fee included', () => {
  const draft = newDraft(zone, { amount: '50000', account: 'crdb' });
  expect(belowZero(draft, [crdb])).toBeUndefined();
  expect(belowZero({ ...draft, fee: '1' }, [crdb])).toEqual({ name: 'CRDB', balance: -100 });
});

test('an entry from before the opening balance is noticed', () => {
  const openings = [entry({ type: 'opening', occurred_at: '2026-12-19T21:00:00Z' })];
  const draft = newDraft(zone, { account: 'crdb', day: '2026-12-19' });
  expect(beforeOpening(draft, openings, zone)).toEqual({ name: 'CRDB', day: '2026-12-20' });
  expect(beforeOpening({ ...draft, day: '2026-12-20' }, openings, zone)).toBeUndefined();
  expect(beforeOpening({ ...draft, account: 'mpesa' }, openings, zone)).toBeUndefined();
});

test('recent values are different and newest first', () => {
  const list = ['Bolt', '', 'Duka', 'Bolt', 'Luku'].map((payee) => entry({ payee }));
  expect(recent(list, ({ payee }) => payee, 2)).toEqual(['Bolt', 'Duka']);
});
