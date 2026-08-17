'use client';

import { IconChevronRight } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';

type CitizenAppealDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function CitizenAppealDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель обращения',
  onClose,
}: CitizenAppealDetailPanelToggleProps) {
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
