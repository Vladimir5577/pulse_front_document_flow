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

/**
 * Все четыре статуса ложатся на заливку (accent/success/warning/danger), поэтому
 * текст и иконка белые явно, а не через переменные темы: `--snow` и `--eclipse`
 * объявлены лишь в двух темах, и в остальных подпись сливалась с фоном.
 */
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
      className={cn('max-w-full shrink-0 flex-nowrap whitespace-nowrap text-white', className)}
    >
      <StatusIcon className="size-3.5 shrink-0 text-white" />
      <Chip.Label className="whitespace-nowrap text-white">{statusLabel}</Chip.Label>
    </Chip>
  );
}
