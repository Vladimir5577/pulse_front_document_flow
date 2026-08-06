import { Chip } from '@heroui/react';

import type { PurchaseChoice } from '@/types/features/purchases';

interface UrgencyChipProps {
  priority: PurchaseChoice;
}

export function UrgencyChip({ priority }: UrgencyChipProps) {
  if (priority.value !== 'URGENT') {
    return null;
  }

  return (
    <Chip size="sm" color="danger" variant="primary" className="text-white">
      Срочно
    </Chip>
  );
}
