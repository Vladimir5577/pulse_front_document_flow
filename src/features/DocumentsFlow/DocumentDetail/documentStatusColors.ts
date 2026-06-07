type StatusChipColor = 'accent' | 'default' | 'success' | 'warning' | 'danger';

const STATUS_COLOR_BY_VALUE: Record<string, StatusChipColor> = {
  NEW: 'accent',
  VIEWED: 'default',
  IN_PROGRESS: 'accent',
  UNDER_REVIEW: 'accent',
  APPROVED: 'success',
  REJECTED: 'danger',
  COMPLETED: 'default',
  DRAFT: 'default',
};

export function resolveDocumentStatusChipColor(
  status?: string | null,
  statusLabel?: string | null,
): StatusChipColor {
  if (status) {
    const normalized = status.toUpperCase();
    const mapped = STATUS_COLOR_BY_VALUE[normalized];
    if (mapped) return mapped;
  }

  const label = statusLabel?.toLowerCase() ?? '';
  if (label.includes('утверж')) return 'success';
  if (label.includes('отклон')) return 'danger';
  if (label.includes('работ')) return 'accent';
  if (label.includes('рассмотр')) return 'accent';
  if (label.includes('нов')) return 'accent';
  if (label.includes('просмотр')) return 'default';
  if (label.includes('выполн')) return 'default';

  return 'default';
}
