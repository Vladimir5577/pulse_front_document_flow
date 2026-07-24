'use client';

import { Button, IconChevronRight } from '@heroui/react';

type VacancyDetailPanelToggleProps = {
  className?: string;
  collapseLabel?: string;
  onClose: () => void;
};

export function VacancyDetailPanelToggle({
  className,
  collapseLabel = 'Скрыть панель вакансии',
  onClose,
}: VacancyDetailPanelToggleProps) {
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
