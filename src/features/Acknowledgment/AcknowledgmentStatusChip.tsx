'use client';

import {
  Archive,
  CircleCheck,
  CircleDashed,
  CircleXmark,
  Clock,
  Pencil,
  TriangleExclamation,
} from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import {
  getDocumentStatusChipClassName,
  resolveDocumentStatusChipColor,
  toHeroUiChipColor,
} from '@/features/DocumentsFlow/DocumentDetail/documentStatusColors';
import '@/features/DocumentsFlow/DocumentDetail/documentStatusColors.css';
import { cn } from '@/lib/utils';
import type { AckDocument, AckStats } from '@/types/features/acknowledgment';

import { ackLifecycle, ackStatusLabel } from './utils';

type AcknowledgmentStatusChipProps = {
  status: string | null | undefined;
  label?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  ACKNOWLEDGED: CircleCheck,
  DISAGREED: CircleXmark,
  LATER: Clock,
  DRAFT: Pencil,
  PUBLISHED: CircleCheck,
  ARCHIVED: Archive,
};

export function AcknowledgmentStatusChip({
  status,
  label,
  size = 'sm',
  className,
}: AcknowledgmentStatusChipProps) {
  const text = label || ackStatusLabel(status);
  const color = resolveDocumentStatusChipColor(status, text);
  const StatusIcon = STATUS_ICON[status ?? ''] ?? CircleDashed;

  return (
    <Chip
      size={size}
      color={toHeroUiChipColor(color)}
      variant="soft"
      title={text}
      aria-label={text}
      className={cn(
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        getDocumentStatusChipClassName(color),
        className,
      )}
    >
      <StatusIcon className="size-3.5 shrink-0" />
      <Chip.Label className="whitespace-nowrap">{text}</Chip.Label>
    </Chip>
  );
}

type AcknowledgmentLifecycleChipProps = {
  document: Pick<AckDocument, 'publishedAt' | 'archivedAt' | 'isDraft'>;
  size?: 'sm' | 'md' | 'lg';
};

export function AcknowledgmentLifecycleChip({
  document,
  size = 'sm',
}: AcknowledgmentLifecycleChipProps) {
  const life = ackLifecycle(document);

  return <AcknowledgmentStatusChip status={life.key.toUpperCase()} label={life.label} size={size} />;
}

export function AcknowledgmentOverdueChip({ size = 'sm' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <Chip
      size={size}
      color="danger"
      variant="soft"
      title="Просрочен"
      aria-label="Просрочен"
      className={cn('max-w-full shrink-0 flex-nowrap whitespace-nowrap', getDocumentStatusChipClassName('danger'))}
    >
      <TriangleExclamation className="size-3.5 shrink-0" />
      <Chip.Label>Просрочен</Chip.Label>
    </Chip>
  );
}

export function AcknowledgmentStatsChips({ stats }: { stats: AckStats }) {
  return (
    <div className="flex flex-wrap gap-2">
      <AcknowledgmentStatusChip status="ACKNOWLEDGED" label={`Ознакомлены ${stats.acknowledged}`} />
      <AcknowledgmentStatusChip status="DISAGREED" label={`Не согласны ${stats.disagreed}`} />
      <AcknowledgmentStatusChip status="LATER" label={`Позже ${stats.later}`} />
      <AcknowledgmentStatusChip status={null} label={`Не отмечены ${stats.pending}`} />
    </div>
  );
}
