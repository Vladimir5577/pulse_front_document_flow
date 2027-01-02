'use client';

import { CircleCheck, CircleDashed, CircleXmark, Wrench } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';

import { cn } from '@/lib/utils';

import { getInventoryStatusColor, getInventoryStatusLabel } from '../utils';

const STATUS_ICON: Record<string, typeof CircleDashed> = {
  in_stock: CircleDashed,
  in_use: CircleCheck,
  under_repair: Wrench,
  written_off: CircleXmark,
};

type InventoryStatusChipProps = {
  status: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

export function InventoryStatusChip({
  status,
  size = 'sm',
  className,
}: InventoryStatusChipProps) {
  const StatusIcon = STATUS_ICON[status] ?? CircleDashed;
  const statusLabel = getInventoryStatusLabel(status);

  return (
    <Chip
      size={size}
      color={getInventoryStatusColor(status)}
      variant="primary"
      title={statusLabel}
      aria-label={statusLabel}
      className={cn('max-w-full shrink-0 flex-nowrap whitespace-nowrap', className)}
    >
      <StatusIcon className="size-3.5 shrink-0" />
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
