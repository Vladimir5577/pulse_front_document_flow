'use client';

import { CircleCheck, CircleDashed, CircleXmark, Clock } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { getVoicemailStatusColor, getVoicemailStatusLabel } from './utils';

const STATUS_ICON = {
  new: CircleDashed,
  in_progress: Clock,
  spam: CircleXmark,
  done: CircleCheck,
} as const;

type VoicemailStatusChipProps = {
  status: string;
  size?: 'sm' | 'md' | 'lg';
};

export function VoicemailStatusChip({ status, size = 'sm' }: VoicemailStatusChipProps) {
  const StatusIcon = STATUS_ICON[status as keyof typeof STATUS_ICON] ?? CircleDashed;
  const label = getVoicemailStatusLabel(status);

  return (
    <Chip
      size={size}
      color={getVoicemailStatusColor(status)}
      variant="primary"
      title={label}
      aria-label={label}
      className={cn(
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        status === 'spam' && 'bg-foreground',
      )}
    >
      <StatusIcon className="size-3.5 shrink-0 text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]" />
      <Chip.Label className="whitespace-nowrap text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]">
        {label}
      </Chip.Label>
    </Chip>
  );
}
