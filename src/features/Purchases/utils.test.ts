import { describe, expect, it } from 'vitest';

import { formatPurchaseAmount, getPurchaseProgress } from './utils';

describe('getPurchaseProgress', () => {
  it('цвет меняется ровно на трёх якорях: выход из черновика, директор, оплата счёта', () => {
    const tone = (status: string) => getPurchaseProgress(status).tone;

    expect(tone('DRAFT')).toBe('default');
    expect(['NEW', 'APPROVERS_PENDING', 'APPROVERS_DONE', 'CEO_APPROVE_PENDING'].map(tone))
      .toEqual(['accent', 'accent', 'accent', 'accent']);
    expect(['CEO_APPROVED', 'CONTRACT_PENDING', 'INVOICE_SENT'].map(tone))
      .toEqual(['warning', 'warning', 'warning']);
    expect(['INVOICE_PAID', 'DELIVERED', 'DONE'].map(tone)).toEqual(['success', 'success', 'success']);
  });

  it('заливка не откатывается назад по ходу заявки', () => {
    const path = ['DRAFT', 'NEW', 'APPROVERS_PENDING', 'CEO_APPROVE_PENDING', 'CEO_APPROVED',
      'CONTRACT_PENDING', 'INVOICE_SENT', 'INVOICE_PAID', 'DELIVERED', 'DONE'];
    const steps = path.map((status) => getPurchaseProgress(status).step);

    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(steps.at(-1)).toBe(getPurchaseProgress('DONE').total - 1);
  });

  it('REJECTED — красный на шаге «Новая», CANCELLED — пустой прогресс', () => {
    expect(getPurchaseProgress('REJECTED')).toMatchObject({ step: 1, tone: 'danger' });
    expect(getPurchaseProgress('CANCELLED')).toMatchObject({ step: -1, tone: 'default' });
  });
});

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
