'use client';

import {
  CircleCheck,
  CircleDashed,
  CircleQuestion,
  CircleXmark,
  Clock,
  PaperPlane,
} from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { getContractApplicationStatusColor } from '../utils';

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  new: CircleDashed,
  in_review: Clock,
  contract_sent: PaperPlane,
  signed: CircleCheck,
  rejected: CircleXmark,
  other: CircleQuestion,
};

type ContractApplicationStatusChipProps = {
  status: string;
  statusLabel: string;
  size?: 'sm' | 'md' | 'lg';
};

export function ContractApplicationStatusChip({
  status,
  statusLabel,
  size = 'sm',
}: ContractApplicationStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;

  return (
    <Chip
      size={size}
      color={getContractApplicationStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        status === 'contract_sent' && 'bg-[var(--analytics-series-violet)]/20 text-foreground',
      )}
    >
      <StatusIcon className="size-3.5 shrink-0" />
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
