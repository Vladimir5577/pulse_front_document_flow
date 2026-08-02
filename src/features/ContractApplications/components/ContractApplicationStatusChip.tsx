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
  /** Только иконка (для колонки №). */
  iconOnly?: boolean;
};

export function ContractApplicationStatusChip({
  status,
  statusLabel,
  size = 'sm',
  iconOnly = false,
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
        'shrink-0 flex-nowrap',
        iconOnly
          ? '!size-5 !min-w-5 !max-w-5 items-center justify-center gap-0 !rounded-full !p-0 leading-none'
          : 'max-w-full whitespace-nowrap',
        // #AD71DD = Kanban `bg-lilac` (в HeroUI нет purple)
        isLilac && 'bg-[#AD71DD] text-white',
      )}
    >
      <StatusIcon
        className={cn(
          'shrink-0',
          iconOnly ? 'size-3' : 'size-3.5',
          isLilac
            ? 'text-white'
            : 'text-[var(--snow)] [[data-theme=dark]_&]:text-[var(--eclipse)] [[data-theme$=-dark]_&]:text-[var(--eclipse)]',
        )}
      />
      {iconOnly ? null : (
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
      )}
    </Chip>
  );
}
