import { describe, expect, it } from 'vitest';

import { formatPurchaseAmount } from './utils';

describe('formatPurchaseAmount', () => {
  it('не содержит переносимых пробелов — сумма не должна разъезжаться по строкам', () => {
    for (const value of [0, 42, 618000, 1234567.89]) {
      expect(formatPurchaseAmount(value)).not.toMatch(/ /);
    }
  });

  it('форматирует по-русски с NBSP-разделителями', () => {
    expect(formatPurchaseAmount(618000)).toBe('618\u00A0000\u00A0₽');
    expect(formatPurchaseAmount(1234567.89)).toBe('1\u00A0234\u00A0567,89\u00A0₽');
  });
});
