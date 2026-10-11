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
  const customBg =
    status === 'contract_sent'
      ? 'bg-[oklch(65.56%_0.1647_308.14)] text-white'
      : status === 'other'
        ? 'bg-[oklch(56.93%_0_none)] text-white'
        : null;

  return (
    <Chip
      size={size}
      color={getContractApplicationStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        // oklch(65.56% 0.1647 308.14) = #AD71DD = Kanban `bg-lilac` (в HeroUI нет purple)
        customBg,
      )}
    >
      <StatusIcon
        className={cn(
          'size-3.5 shrink-0',
          customBg
            ? 'text-white'
            : 'text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
        )}
      />
      <Chip.Label
        className={cn(
          'whitespace-nowrap',
          customBg
            ? 'text-white'
            : 'text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
        )}
      >
        {statusLabel}
      </Chip.Label>
    </Chip>
  );
}
