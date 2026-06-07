export type StatusChipColor = 'accent' | 'default' | 'success' | 'warning' | 'danger';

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

const STATUS_SEGMENT_ITEM_CLASS: Record<StatusChipColor, string> = {
  accent:
    'bg-accent-soft text-accent-soft-foreground data-[selected=true]:text-accent-foreground [&[data-selected=true]_.segment__indicator]:bg-accent',
  default:
    'bg-default text-muted data-[selected=true]:text-default-foreground [&[data-selected=true]_.segment__indicator]:bg-default',
  success:
    'bg-success-soft text-success-soft-foreground data-[selected=true]:text-success-foreground [&[data-selected=true]_.segment__indicator]:bg-success',
  warning:
    'bg-warning-soft text-warning-soft-foreground data-[selected=true]:text-warning-foreground [&[data-selected=true]_.segment__indicator]:bg-warning',
  danger:
    'bg-danger-soft text-danger-soft-foreground data-[selected=true]:text-danger-foreground [&[data-selected=true]_.segment__indicator]:bg-danger',
};

export function getDocumentStatusSegmentItemClass(color: StatusChipColor): string {
  return STATUS_SEGMENT_ITEM_CLASS[color];
}
