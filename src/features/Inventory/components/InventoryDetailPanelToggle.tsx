'use client';

import { IconChevronRight } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';

type InventoryDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function InventoryDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель позиции',
  onClose,
}: InventoryDetailPanelToggleProps) {
  return (
    <ButtonIcon
      label={collapseLabel}
      className={className}
      size="sm"
      variant="tertiary"
      onPress={onClose}
    >
      <IconChevronRight className="size-4" />
    </ButtonIcon>
  );
}
