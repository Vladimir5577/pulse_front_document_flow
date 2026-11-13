import { describe, expect, it } from 'vitest';

import type { WeighingAuditRecord } from '@/types/features/weighing';

import { describeAudit } from './auditFormat';

function record(payload: WeighingAuditRecord['payload'], action = 'edited'): WeighingAuditRecord {
  return { id: 1, action, userId: 1, userName: 'system', payload, createdAt: '' };
}

describe('describeAudit', () => {
  it('renders session changes as было → стало', () => {
    const text = describeAudit(
      record({ changes: { firstWeightKg: { old: 1000, new: 1200 } } }),
    );
    expect(text).toContain('Вес 1, кг');
    expect(text).toContain('→');
  });

  it('renders document diff with the document name', () => {
    const text = describeAudit(
      record(
        {
          kind: 'ttn',
          changes: {
            ttnNumber: { old: '', new: '123' },
            priceCargo: { old: 0, new: 1500 },
          },
        },
        'document_saved',
      ),
    );
    expect(text).toContain('ТТН');
    expect(text).toContain('Номер ТТН');
    expect(text).toContain('Цена груза');
  });

  it('falls back to the saved document label without a diff', () => {
    expect(describeAudit(record({ kind: 'invoice' }, 'document_saved'))).toBe(
      'Счёт-фактура сохранён',
    );
  });

  it('renders legacy weight payloads', () => {
    expect(describeAudit(record({ secondWeightKg: 2500 }))).toContain('Вес');
    expect(describeAudit(record({ secondWeightKg: 2500 }))).toContain('500');
  });
});
