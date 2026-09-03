import { describe, expect, it } from 'vitest';

import { resolveDocumentStatusChipColor } from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import type { AckStats } from '@/types/features/acknowledgment';

import {
  ackAudienceLabel,
  ackCoveragePercent,
  ackLifecycle,
  ackReportFilterCount,
  ackStatusLabel,
  isAckStatusFinal,
} from './utils';

const stats: AckStats = {
  total: 10,
  done: 4,
  acknowledged: 3,
  disagreed: 1,
  later: 2,
  pending: 4,
};

describe('ackLifecycle', () => {
  it('draft when unpublished', () => {
    expect(ackLifecycle({ isDraft: true, publishedAt: null, archivedAt: null }).key).toBe('draft');
    expect(ackLifecycle({ publishedAt: null, archivedAt: null }).label).toBe('Черновик');
  });

  it('published when publishedAt is set', () => {
    expect(ackLifecycle({ publishedAt: '2026-01-01', archivedAt: null }).key).toBe('published');
  });

  it('archived wins over published', () => {
    expect(
      ackLifecycle({ publishedAt: '2026-01-01', archivedAt: '2026-02-01' }).key,
    ).toBe('archived');
  });
});

describe('ack status labels', () => {
  it('falls back to Не отмечен', () => {
    expect(ackStatusLabel(null)).toBe('Не отмечен');
    expect(ackStatusLabel(undefined)).toBe('Не отмечен');
  });

  it('maps known statuses', () => {
    expect(ackStatusLabel('ACKNOWLEDGED')).toBe('Ознакомлен');
    expect(ackStatusLabel('DISAGREED')).toBe('Ознакомлен, не согласен');
    expect(ackStatusLabel('LATER')).toBe('Ознакомлюсь позже');
  });

  it('final only for acknowledged and disagreed', () => {
    expect(isAckStatusFinal('ACKNOWLEDGED')).toBe(true);
    expect(isAckStatusFinal('DISAGREED')).toBe(true);
    expect(isAckStatusFinal('LATER')).toBe(false);
    expect(isAckStatusFinal(null)).toBe(false);
  });
});

describe('ackReportFilterCount', () => {
  it('reads the matching slice', () => {
    expect(ackReportFilterCount(stats, '')).toBe(10);
    expect(ackReportFilterCount(stats, 'pending')).toBe(4);
    expect(ackReportFilterCount(stats, 'ACKNOWLEDGED')).toBe(3);
    expect(ackReportFilterCount(stats, 'DISAGREED')).toBe(1);
    expect(ackReportFilterCount(stats, 'LATER')).toBe(2);
  });

  it('is null without stats', () => {
    expect(ackReportFilterCount(null, '')).toBeNull();
  });
});

describe('ackCoveragePercent / audience', () => {
  it('clamps coverage', () => {
    expect(ackCoveragePercent(0, 0)).toBe(0);
    expect(ackCoveragePercent(1, 4)).toBe(25);
    expect(ackCoveragePercent(5, 4)).toBe(100);
  });

  it('labels audience', () => {
    expect(ackAudienceLabel('ALL')).toBe('Все сотрудники');
    expect(ackAudienceLabel('SELECTED')).toBe('Выбранные сотрудники');
    expect(ackAudienceLabel(null)).toBe('—');
  });
});

describe('status colors', () => {
  it('keeps disagreed red even when label starts with Ознакомлен', () => {
    expect(resolveDocumentStatusChipColor('DISAGREED', 'Ознакомлен, не согласен')).toBe('danger');
  });

  it('maps ack and lifecycle codes', () => {
    expect(resolveDocumentStatusChipColor('ACKNOWLEDGED', 'Ознакомлен')).toBe('success');
    expect(resolveDocumentStatusChipColor('LATER', 'Ознакомлюсь позже')).toBe('warning');
    expect(resolveDocumentStatusChipColor('DRAFT', 'Черновик')).toBe('warning');
    expect(resolveDocumentStatusChipColor('PUBLISHED', 'Опубликован')).toBe('success');
    expect(resolveDocumentStatusChipColor(null, 'Не отмечен')).toBe('default');
  });
});
