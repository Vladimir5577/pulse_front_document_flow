'use client';

import { CircleCheck, CircleDashed, Clock } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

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
}

export function CitizenAppealStatusChip({
  status,
  statusLabel,
  size = 'sm',
}: CitizenAppealStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;

  return (
    <Chip
      size={size}
      color={getCitizenAppealStatusColor(status)}
      variant="soft"
      className="max-w-full shrink-0 flex-nowrap whitespace-nowrap"
    >
      <StatusIcon className="size-3.5 shrink-0" />
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
