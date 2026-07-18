export type StatusChipColor =
  | 'accent'
  | 'completed'
  | 'danger'
  | 'default'
  | 'success'
  | 'warning';

type HeroUiChipColor = 'accent' | 'danger' | 'default' | 'success' | 'warning';

const STATUS_COLOR_BY_VALUE: Record<string, StatusChipColor> = {
  DRAFT: 'warning',
  NEW: 'accent',
  VIEWED: 'default',
  IN_PROGRESS: 'accent',
  IN_REVIEW: 'warning',
  UNDER_REVIEW: 'warning',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  DONE: 'completed',
  COMPLETED: 'completed',
  CANCELLED: 'default',
};

function resolveFromStatusText(text: string): StatusChipColor | null {
  if (text.includes('утверж')) return 'success';
  if (text.includes('отклон')) return 'danger';
  if (text.includes('рассмотр') || text.includes('согласован')) return 'warning';
  if (text.includes('чернов')) return 'warning';
  if (text.includes('работ')) return 'accent';
  if (text.includes('выполн')) return 'completed';
  if (text.includes('нов')) return 'accent';
  if (text.includes('просмотр')) return 'default';
  if (text.includes('отмен')) return 'default';

  return null;
}

export function resolveDocumentStatusChipColor(
  status?: string | null,
  statusLabel?: string | null,
): StatusChipColor {
  const fromLabel = resolveFromStatusText(statusLabel?.toLowerCase() ?? '');
  if (fromLabel) return fromLabel;

  if (status) {
    const normalized = status.toUpperCase();
    const mapped = STATUS_COLOR_BY_VALUE[normalized];
    if (mapped) return mapped;
  }

  const fromStatus = resolveFromStatusText(status?.toLowerCase() ?? '');
  if (fromStatus) return fromStatus;

  return 'default';
}

export function toHeroUiChipColor(color: StatusChipColor): HeroUiChipColor {
  if (color === 'completed') return 'default';
  return color;
}

export function getDocumentStatusChipClassName(color: StatusChipColor): string {
  if (color === 'completed') return 'document-status-chip document-status-chip--completed';
  return 'document-status-chip';
}

// Tailwind treats "_" as a space in arbitrary selectors — use data-slot, not ".segment__indicator".
const STATUS_SEGMENT_ITEM_CLASS: Record<StatusChipColor, string> = {
  accent:
    'bg-accent-soft text-accent-soft-foreground data-[selected=true]:text-accent-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-accent',
  default:
    'bg-default text-muted data-[selected=true]:text-default-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-default',
  success:
    'bg-success-soft text-success-soft-foreground data-[selected=true]:text-success-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success',
  warning:
    'bg-warning-soft text-warning-soft-foreground data-[selected=true]:text-warning-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning',
  danger:
    'bg-danger-soft text-danger-soft-foreground data-[selected=true]:text-danger-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-danger',
  completed:
    'bg-[var(--status-completed-soft)] text-[var(--status-completed-soft-foreground)] data-[selected=true]:text-[var(--status-completed-foreground)] [&[data-selected=true]_[data-slot=segment-indicator]]:bg-[var(--status-completed)]',
};

export function getDocumentStatusSegmentItemClass(color: StatusChipColor): string {
  return STATUS_SEGMENT_ITEM_CLASS[color];
}

// Невыбранные сегменты приглушены (без цветной заливки) — цвет только на выбранном.
const STATUS_SEGMENT_ITEM_MUTED_CLASS: Record<StatusChipColor, string> = {
  accent:
    'text-muted data-[selected=true]:text-accent-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-accent',
  default:
    'text-muted data-[selected=true]:text-default-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-default',
  success:
    'text-muted data-[selected=true]:text-success-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-success',
  warning:
    'text-muted data-[selected=true]:text-warning-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-warning',
  danger:
    'text-muted data-[selected=true]:text-danger-foreground [&[data-selected=true]_[data-slot=segment-indicator]]:bg-danger',
  completed:
    'text-muted data-[selected=true]:text-[var(--status-completed-foreground)] [&[data-selected=true]_[data-slot=segment-indicator]]:bg-[var(--status-completed)]',
};

export function getDocumentStatusSegmentItemMutedClass(color: StatusChipColor): string {
  return STATUS_SEGMENT_ITEM_MUTED_CLASS[color];
}

/** Лиловый акцент статуса «Выполнен» — иконки типов документов, метки групп. */
export const DOCUMENT_STATUS_COMPLETED_ACCENT = 'var(--status-completed-soft-foreground)';
