import { expect, test } from 'vitest';
import { moveOf } from './slide';

const at = (address: string, beside = false) => {
  const { pathname, search } = new URL(address, 'http://x');
  return { pathname, search, state: beside ? { beside: true } : null };
};

test('pages open to the right and return to the left', () => {
  expect(moveOf(at('/'), at('/statements'), 'PUSH')).toBe('deeper');
  expect(moveOf(at('/statements'), at('/'), 'POP')).toBe('back');
  expect(moveOf(at('/accounts'), at('/accounts/1'), 'PUSH')).toBe('deeper');
  expect(moveOf(at('/accounts/1'), at('/accounts'), 'PUSH')).toBe('back');
  expect(moveOf(at('/'), at('/?view=charts'), 'PUSH')).toBe('deeper');
});

test('the bar changes pages at once, an action opens the same page beside', () => {
  expect(moveOf(at('/'), at('/wealth'), 'PUSH')).toBe('none');
  expect(moveOf(at('/'), at('/wealth?view=debts', true), 'PUSH')).toBe('deeper');
  expect(moveOf(at('/wealth?view=debts', true), at('/'), 'POP')).toBe('back');
  expect(moveOf(at('/'), at('/wealth', true), 'POP')).toBe('deeper');
});

test('filters and signing in do not move', () => {
  expect(moveOf(at('/activity'), at('/activity?q=a'), 'REPLACE')).toBe('none');
  expect(moveOf(at('/auth/sign-in'), at('/'), 'REPLACE')).toBe('none');
});
