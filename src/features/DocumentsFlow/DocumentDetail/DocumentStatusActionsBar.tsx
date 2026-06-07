'use client';

import { Button } from '@heroui/react';

import type { DocumentStatusChoiceDto } from '@/types/features/documentsFlow';

import { resolveDocumentStatusChipColor } from './documentStatusColors';

const BUTTON_VARIANT_BY_COLOR = {
  accent: 'primary',
  default: 'secondary',
  success: 'primary',
  warning: 'secondary',
  danger: 'danger',
} as const;

type DocumentStatusActionsBarProps = {
  allowedStatuses: DocumentStatusChoiceDto[];
  currentStatus: string | null;
  disabled?: boolean;
  saving?: boolean;
  onSelectStatus: (status: string) => void;
};

export function DocumentStatusActionsBar({
  allowedStatuses,
  currentStatus,
  disabled,
  saving,
  onSelectStatus,
}: DocumentStatusActionsBarProps) {
  if (allowedStatuses.length === 0) return null;

  return (
    <div className="border-separator bg-background sticky bottom-0 z-10 flex flex-wrap gap-2 border-t px-4 py-3">
      {allowedStatuses.map((item) => {
        const color = resolveDocumentStatusChipColor(item.value, item.label);
        const variant = BUTTON_VARIANT_BY_COLOR[color] ?? 'secondary';
        const isActive = currentStatus === item.value;

        return (
          <Button
            key={item.value}
            isDisabled={disabled || saving || isActive}
            size="sm"
            variant={variant}
            onPress={() => onSelectStatus(item.value)}
          >
            {item.label}
          </Button>
        );
      })}
    </div>
  );
}
