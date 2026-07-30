'use client';

import { Chip } from '@heroui/react';

import { getTkoVehicleStatusColor } from '../utils';

type VehicleStatusChipProps = {
  status: string;
  statusLabel: string;
  size?: 'sm' | 'md' | 'lg';
};

export function VehicleStatusChip({
  status,
  statusLabel,
  size = 'sm',
}: VehicleStatusChipProps) {
  const isNeutral = status === 'written_off';

  return (
    <Chip
      size={size}
      color={getTkoVehicleStatusColor(status)}
      variant="primary"
      className={[
        'w-fit max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        isNeutral ? '[--chip-fg:black]' : '[--chip-fg:white]',
      ].join(' ')}
    >
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
