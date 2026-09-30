import { Chip } from '@heroui/react';

import type { PurchaseChoice, PurchaseCurrentStage } from '@/types/features/purchases';

import { getPurchaseStatusColor, isPurchaseInExecution } from '../utils/utils';

interface StatusChipProps {
  status: PurchaseChoice;
  currentStage?: PurchaseCurrentStage | null;
}

export function StatusChip({ status, currentStage }: StatusChipProps) {
  const inExecution = isPurchaseInExecution(status.value, currentStage);
  const color = inExecution ? 'warning' : getPurchaseStatusColor(status.value);

  return (
    <Chip
      size="sm"
      color={color}
      variant="primary"
      className={color !== 'default' ? 'text-white' : ''}
    >
      {inExecution ? 'На исполнении' : status.label}
    </Chip>
  );
}
