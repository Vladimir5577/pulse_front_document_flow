import { expect, it } from 'vitest';
import { sumMetricWeekDays } from './sumMetricWeekDays';

it.each([
  ['text', [' note ', ' ', '', '0'], '2'],
  ['text', [' ', ''], '—'],
  ['num', [], '—'],
  ['num', ['', 'NaN', 'Infinity', '1,25'], '—'],
  ['num', ['0'], '0'],
  ['num', ['  '], '0'],
  ['num', ['1.234', 'bad', '2'], '3.23'],
  ['num', ['2', '-2'], '0'],
] as const)('totals %s data %j', (type, values, expected) => {
  const days = values.map((value) => ({
    date: '', dow: '', short: '', values: { value, other: '99' },
  }));
  expect(sumMetricWeekDays(days, { key: 'value', label: '', unit: '', type })).toBe(expected);
});
