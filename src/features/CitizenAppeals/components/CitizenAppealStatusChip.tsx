'use client';

import { CircleCheck, CircleDashed, Clock } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { getCitizenAppealStatusColor, getCitizenAppealStatusLabel } from '../utils';

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  new: CircleDashed,
  in_progress: Clock,
  done: CircleCheck,
};

interface CitizenAppealStatusChipProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CitizenAppealStatusChip({
  status,
  size = 'sm',
}: CitizenAppealStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;
  const label = getCitizenAppealStatusLabel(status);

  return (
    <Chip
      size={size}
      color={getCitizenAppealStatusColor(status)}
      variant="primary"
      title={label}
      aria-label={label}
      className="max-w-full shrink-0 flex-nowrap whitespace-nowrap"
    >
      <StatusIcon className="size-3.5 shrink-0 text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]" />
      <Chip.Label className="whitespace-nowrap text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]">
        {label}
      </Chip.Label>
    </Chip>
  );
}
