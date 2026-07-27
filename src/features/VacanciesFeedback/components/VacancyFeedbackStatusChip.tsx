'use client';

import { Chip } from '@heroui/react';

import { getVacancyFeedbackStatusColor } from '../utils';

type VacancyFeedbackStatusChipProps = {
  status: string;
  statusLabel: string;
  size?: 'sm' | 'md' | 'lg';
};

export function VacancyFeedbackStatusChip({
  status,
  statusLabel,
  size = 'sm',
}: VacancyFeedbackStatusChipProps) {
  const isArchived = status === 'archived';

  return (
    <Chip
      size={size}
      color={getVacancyFeedbackStatusColor(status)}
      variant="primary"
      className={[
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        isArchived ? '[--chip-fg:black]' : '[--chip-fg:white]',
      ].join(' ')}
    >
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
