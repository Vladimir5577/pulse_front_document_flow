'use client';

import type { Key } from '@heroui/react';
import { Label } from '@heroui/react';
import { Segment } from '@heroui-pro/react';

import { cn } from '@/lib/utils';
import type { DocumentStatusChoiceDto } from '@/types/features/documentsFlow';

import {
  getDocumentStatusSegmentItemClass,
  getDocumentStatusSegmentItemMutedClass,
  resolveDocumentStatusChipColor,
} from './documentStatusColors';

type DocumentStatusActionsBarProps = {
  allowedStatuses: DocumentStatusChoiceDto[];
  currentStatus: string | null;
  ariaLabel?: string;
  disabled?: boolean;
  label?: string;
  saving?: boolean;
  /** Невыбранные сегменты гасить (цвет только на выбранном). Для бинарного выбора статуса. */
  mutedUnselected?: boolean;
  /** Кнопки по ширине содержимого, а не во всю строку. */
  compact?: boolean;
  onSelectStatus: (status: string) => void;
};

export function DocumentStatusActionsBar({
  allowedStatuses,
  currentStatus,
  ariaLabel,
  disabled,
  label = 'Изменить ваш статус',
  saving,
  mutedUnselected = false,
  compact = false,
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
    <div className={cn('flex flex-col gap-2', compact ? 'items-start' : undefined)}>
      <Label>{label}</Label>
      <Segment
        aria-label={ariaLabel ?? label}
        className={cn(
          'document-status-segment flex-wrap',
          compact ? 'document-status-segment--compact gap-1' : 'w-full gap-4',
        )}
        isDisabled={disabled || saving}
        selectedKey={currentStatus}
        size="sm"
        variant="ghost"
        onSelectionChange={handleSelectionChange}
      >
        {allowedStatuses.map((item) => {
          const color = resolveDocumentStatusChipColor(item.value, item.label);
          const itemClass = mutedUnselected
            ? getDocumentStatusSegmentItemMutedClass(color)
            : getDocumentStatusSegmentItemClass(color);

          return (
            <Segment.Item
              key={item.value}
              className={cn(compact ? 'min-w-fit' : 'min-w-fit flex-1', itemClass)}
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
