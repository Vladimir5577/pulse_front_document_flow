'use client';

import { CircleCheck, CircleDashed, Clock } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { getCitizenAppealStatusColor } from './utils';

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  new: CircleDashed,
  in_progress: Clock,
  done: CircleCheck,
};

interface CitizenAppealStatusChipProps {
  status: string;
  statusLabel: string;
  size?: 'sm' | 'md' | 'lg';
  /** Только иконка в soft-чипе (для колонки №). */
  iconOnly?: boolean;
}

export function CitizenAppealStatusChip({
  status,
  statusLabel,
  size = 'sm',
  iconOnly = false,
}: CitizenAppealStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;

  return (
    <Chip
      size={size}
      color={getCitizenAppealStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'shrink-0 flex-nowrap',
        iconOnly
          ? '!size-5 !min-w-5 !max-w-5 items-center justify-center gap-0 !rounded-full !p-0 leading-none'
          : 'max-w-full whitespace-nowrap',
      )}
    >
      <StatusIcon
        className={cn(
          'shrink-0 text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
          iconOnly ? 'size-3' : 'size-3.5',
        )}
      />
      {iconOnly ? null : (
        <Chip.Label className="whitespace-nowrap text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]">
          {statusLabel}
        </Chip.Label>
      )}
    </Chip>
  );
}
