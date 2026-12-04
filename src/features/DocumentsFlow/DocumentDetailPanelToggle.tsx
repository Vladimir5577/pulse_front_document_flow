'use client';

import { IconChevronRight } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';

type DocumentDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function DocumentDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель документа',
  onClose,
}: DocumentDetailPanelToggleProps) {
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
