'use client';

import { Button, IconChevronRight } from '@heroui/react';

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
    <Button
      isIconOnly
      aria-label={collapseLabel}
      className={className}
      size="sm"
      type="button"
      variant="tertiary"
      onPress={onClose}
    >
      <IconChevronRight className="size-4" />
    </Button>
  );
}
