'use client';

import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { ackLifecycle, ackStatusColor, ackStatusLabel } from './utils';
import type { AckDocument, AckStatus } from '@/types/features/acknowledgment';

type AcknowledgmentStatusChipProps = {
  status: AckStatus | string | null | undefined;
  label?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

export function AcknowledgmentStatusChip({
  status,
  label,
  size = 'sm',
  className,
}: AcknowledgmentStatusChipProps) {
  const text = label || ackStatusLabel(status);
  const color = ackStatusColor(status);

  return (
    <Chip
      size={size}
      color={color}
      variant={status ? 'primary' : 'soft'}
      className={cn('max-w-full shrink-0 whitespace-nowrap', status && 'text-white', className)}
    >
      <Chip.Label className={cn('whitespace-nowrap', status && 'text-white')}>{text}</Chip.Label>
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

  return (
    <Chip size={size} color={life.color} variant="soft">
      <Chip.Label>{life.label}</Chip.Label>
    </Chip>
  );
}
