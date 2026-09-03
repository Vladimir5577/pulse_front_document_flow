import type {
  AckAudience,
  AckDocument,
  AckReportFilter,
  AckStats,
  AckStatus,
} from '@/types/features/acknowledgment';

import { ACK_STATUS_LABELS } from './constants';

type ChipColor = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export function ackStatusLabel(status: AckStatus | string | null | undefined): string {
  if (!status) return 'Не отмечен';
  return ACK_STATUS_LABELS[status] ?? status;
}

export function ackStatusColor(status: AckStatus | string | null | undefined): ChipColor {
  if (status === 'ACKNOWLEDGED') return 'success';
  if (status === 'DISAGREED') return 'danger';
  if (status === 'LATER') return 'warning';
  return 'default';
}

export function ackLifecycle(doc: Pick<AckDocument, 'publishedAt' | 'archivedAt' | 'isDraft'>): {
  key: 'draft' | 'published' | 'archived';
  label: string;
  color: ChipColor;
} {
  if (doc.archivedAt) return { key: 'archived', label: 'Архив', color: 'default' };
  if (doc.isDraft || !doc.publishedAt) return { key: 'draft', label: 'Черновик', color: 'warning' };
  return { key: 'published', label: 'Опубликован', color: 'success' };
}

export function ackAudienceLabel(audience: AckAudience | string | null | undefined): string {
  if (audience === 'ALL') return 'Все сотрудники';
  if (audience === 'SELECTED') return 'Выбранные сотрудники';
  return '—';
}

export function ackReportFilterCount(
  stats: AckStats | null | undefined,
  filter: '' | AckReportFilter,
): number | null {
  if (!stats) return null;
  if (filter === '') return stats.total;
  if (filter === 'pending') return stats.pending;
  if (filter === 'ACKNOWLEDGED') return stats.acknowledged;
  if (filter === 'DISAGREED') return stats.disagreed;
  if (filter === 'LATER') return stats.later;
  return null;
}

export function isAckStatusFinal(status: AckStatus | string | null | undefined): boolean {
  return status === 'ACKNOWLEDGED' || status === 'DISAGREED';
}

export function ackFileDownloadPath(documentId: number, fileId: number, inline = false): string {
  const base = `/spa/api/acknowledgment/documents/${documentId}/files/${fileId}/download`;
  return inline ? `${base}?inline=1` : base;
}

export function ackCoveragePercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}
