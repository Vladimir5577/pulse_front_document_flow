'use client';

import { IconChevronRight } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';

type PurchaseDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function PurchaseDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель заявки',
  onClose,
}: PurchaseDetailPanelToggleProps) {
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
