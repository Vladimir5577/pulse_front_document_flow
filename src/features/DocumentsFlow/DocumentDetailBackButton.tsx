'use client';

import { ArrowLeft } from '@gravity-ui/icons';

import { ButtonIcon } from '@/components/ButtonIcon';

/** Компактная стрелка «к списку» для мобильной шапки панели документа. */
export function DocumentDetailBackButton({ onBack }: { onBack: () => void }) {
  return (
    <ButtonIcon
      className="-ml-2 mt-0.5 shrink-0 lg:hidden"
      label="Вернуться к списку"
      size="sm"
      variant="ghost"
      onPress={onBack}
    >
      <ArrowLeft className="size-5" />
    </ButtonIcon>
  );
}
