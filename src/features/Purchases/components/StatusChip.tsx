import { Chip } from '@heroui/react';

import type { PurchaseChoice } from '@/types/features/purchases';

import { getPurchaseStatusColor } from '../utils';

interface StatusChipProps {
  status: PurchaseChoice;
}

export function StatusChip({ status }: StatusChipProps) {
  const color = getPurchaseStatusColor(status.value);

  return (
    <Chip
      size="sm"
      color={color}
      variant="primary"
      className={color !== 'default' ? 'text-white' : ''}
    >
      {status.label}
    </Chip>
  );
}
