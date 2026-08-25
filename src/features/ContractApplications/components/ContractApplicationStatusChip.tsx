'use client';

import {
  CircleCheck,
  CircleDashed,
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
  const isLilac = status === 'contract_sent';

  return (
    <Chip
      size={size}
      color={getContractApplicationStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn(
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        // #AD71DD = Kanban `bg-lilac` (в HeroUI нет purple)
        isLilac && 'bg-[#AD71DD] text-white',
      )}
    >
      <StatusIcon
        className={cn(
          'size-3.5 shrink-0',
          isLilac
            ? 'text-white'
            : 'text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
        )}
      />
      <Chip.Label
        className={cn(
          'whitespace-nowrap',
          isLilac
            ? 'text-white'
            : 'text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
        )}
      >
        {statusLabel}
      </Chip.Label>
    </Chip>
  );
}
