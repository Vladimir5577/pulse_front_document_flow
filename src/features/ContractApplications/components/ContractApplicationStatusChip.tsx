'use client';

import { Chip } from '@heroui/react';

import { getContractApplicationStatusColor } from '../utils';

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
  const isNeutral = status === 'new';

  return (
    <Chip
      size={size}
      color={getContractApplicationStatusColor(status)}
      variant="primary"
      className={[
        'max-w-full shrink-0 flex-nowrap whitespace-nowrap',
        isNeutral ? '[--chip-fg:black]' : '[--chip-fg:white]',
      ].join(' ')}
    >
      <Chip.Label className="whitespace-nowrap">{statusLabel}</Chip.Label>
    </Chip>
  );
}
