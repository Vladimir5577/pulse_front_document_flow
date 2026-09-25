import { describe, expect, it } from 'vitest';

import { nextStagePurpose, purchaseDecisionActionLabel } from './utils';

const stage = (position: number, purpose: string, status = 'PENDING') => ({
  position,
  purpose: { value: purpose },
  status: { value: status },
});

describe('purchaseDecisionActionLabel', () => {
  it('у директора перед оплатой — «Передать в оплату»', () => {
    expect(purchaseDecisionActionLabel('SIGN_OFF', 'Директор', 'ROLE', null, 'DIRECTOR', 'PAYMENT'))
      .toBe('Передать в оплату: Директор');
  });

  it('обычная подпись — «Согласовать», оплата — «Оплачено»', () => {
    expect(purchaseDecisionActionLabel('SIGN_OFF', 'Юристы', 'ROLE', null, 'LEGAL', 'SIGN_OFF'))
      .toBe('Согласовать: Юристы');
    expect(purchaseDecisionActionLabel('PAYMENT', 'Финансовый директор', 'ROLE', null, 'FINANCE_DIRECTOR'))
      .toBe('Оплачено: Финансовый директор');
  });
});

describe('nextStagePurpose', () => {
  it('пропущенный этап не считается следующим', () => {
    const stages = [stage(5, 'SIGN_OFF'), stage(7, 'PAYMENT'), stage(6, 'SIGN_OFF', 'SKIPPED')];
    expect(nextStagePurpose(stages, { position: 5 })).toBe('PAYMENT');
    expect(nextStagePurpose(stages, { position: 7 })).toBeUndefined();
    expect(nextStagePurpose(stages, null)).toBeUndefined();
  });
});
