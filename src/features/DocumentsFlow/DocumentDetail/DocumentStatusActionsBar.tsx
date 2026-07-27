'use client';

import type { Key } from '@heroui/react';
import { Label } from '@heroui/react';
import { Segment } from '@heroui-pro/react';

import { cn } from '@/lib/utils';
import type { DocumentStatusChoiceDto } from '@/types/features/documentsFlow';

import {
  getDocumentStatusSegmentItemClass,
  resolveDocumentStatusChipColor,
} from './documentStatusColors';

type DocumentStatusActionsBarProps = {
  allowedStatuses: DocumentStatusChoiceDto[];
  currentStatus: string | null;
  ariaLabel?: string;
  disabled?: boolean;
  label?: string;
  saving?: boolean;
  onSelectStatus: (status: string) => void;
};

export function DocumentStatusActionsBar({
  allowedStatuses,
  currentStatus,
  ariaLabel,
  disabled,
  label = 'Изменить ваш статус',
  saving,
  onSelectStatus,
}: DocumentStatusActionsBarProps) {
  if (allowedStatuses.length === 0) return null;

  const handleSelectionChange = (key: Key) => {
    const nextStatus = String(key);
    if (nextStatus !== currentStatus) {
      onSelectStatus(nextStatus);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <Segment
        aria-label={ariaLabel ?? label}
        className="document-status-segment w-full flex-wrap gap-2 sm:gap-4"
        isDisabled={disabled || saving}
        selectedKey={currentStatus}
        size="sm"
        variant="ghost"
        onSelectionChange={handleSelectionChange}
      >
        {allowedStatuses.map((item) => {
          const color = resolveDocumentStatusChipColor(item.value, item.label);

          return (
            <Segment.Item
              key={item.value}
              className={cn('min-w-fit flex-1', getDocumentStatusSegmentItemClass(color))}
              id={item.value}
            >
              {item.label}
            </Segment.Item>
          );
        })}
      </Segment>
    </div>
  );
}
