'use client';

import {
  Archive,
  CircleCheck,
  CircleDashed,
  CircleXmark,
  Eye,
} from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { getVacancyFeedbackStatusColor } from '../utils';

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  new: CircleDashed,
  viewed: Eye,
  invited: CircleCheck,
  rejected: CircleXmark,
  archived: Archive,
};

type VacancyFeedbackStatusChipProps = {
  status: string;
  statusLabel: string;
  size?: 'sm' | 'md' | 'lg';
  /** Только иконка (для колонки ID). */
  iconOnly?: boolean;
};

export function VacancyFeedbackStatusChip({
  status,
  statusLabel,
  size = 'sm',
  iconOnly = false,
}: VacancyFeedbackStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;
  const isArchived = status === 'archived';

  return (
    <Chip
      size={size}
      color={getVacancyFeedbackStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'shrink-0 flex-nowrap',
        iconOnly
          ? '!size-5 !min-w-5 !max-w-5 items-center justify-center gap-0 !rounded-full !p-0 leading-none'
          : 'max-w-full whitespace-nowrap',
        isArchived ? '[--chip-fg:black]' : '[--chip-fg:white]',
      )}
    >
      <StatusIcon
        className={cn(
          'shrink-0',
          iconOnly ? 'size-3' : 'size-3.5',
          isArchived ? 'text-black' : 'text-white',
        )}
      />
      {iconOnly ? null : (
        <Chip.Label
          className={cn(
            'whitespace-nowrap',
            isArchived ? 'text-black' : 'text-white',
          )}
        >
          {statusLabel}
        </Chip.Label>
      )}
    </Chip>
  );
}
