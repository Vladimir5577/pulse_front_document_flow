'use client';

import { IconChevronRight } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';

type VacancyFeedbackDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function VacancyFeedbackDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель отклика',
  onClose,
}: VacancyFeedbackDetailPanelToggleProps) {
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
