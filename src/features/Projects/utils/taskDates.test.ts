import { afterEach, expect, it, vi } from 'vitest';
import { dateFromLocal, dateToLocal, dueDatesEqual, getDefaultDueDateLocal } from './taskDates';

afterEach(() => {
  vi.useRealTimers();
});

it('clears a due date and ignores missing or invalid input', () => {
  expect(dateFromLocal('')).toBeNull();
  expect(dateFromLocal('not a date')).toBeNull();
  for (const value of [undefined, null, '', 'not a date']) {
    expect(dateToLocal(value)).toBe('');
  }
  expect(dueDatesEqual(null, undefined)).toBe(true);
  expect(dueDatesEqual('2026-01-01T00:00:00Z', null)).toBe(false);
  expect(dueDatesEqual('2026-01-01T00:00:00Z', '2025-12-31T19:00:00-05:00')).toBe(true);
});

it.each([
  [new Date(2026, 11, 31, 23, 57), '2027-01-01T08:00'],
  [new Date(2026, 2, 7, 23, 57), '2026-03-08T08:00'],
  [new Date(2026, 9, 31, 23, 57), '2026-11-01T08:00'],
] as const)('uses tomorrow at 08:00 local time from %s', (now, expected) => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  expect(getDefaultDueDateLocal()).toBe(expected);
  const local = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 8);
  expect(dateFromLocal(expected)).toBe(local.toISOString());
  expect(dateToLocal(local.toISOString())).toBe(expected);
});
