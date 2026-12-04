'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import type { ReactNode } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';

/** Компактная стрелка «к списку» для узкого экрана, где карточка занимает его целиком. */
export function DocumentDetailBackButton({ onBack }: { onBack: () => void }) {
  return (
    <ButtonIcon
      className="-ml-2 mt-0.5 shrink-0"
      label="Вернуться к списку"
      size="sm"
      variant="ghost"
      onPress={onBack}
    >
      <ArrowLeft className="size-5" />
    </ButtonIcon>
  );
}

export function DocumentDetailClose({
  onBack,
  detailPanelToggle,
}: {
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
}) {
  if (!onBack && !detailPanelToggle) return null;
  return (
    <>
      {onBack && !detailPanelToggle ? <DocumentDetailBackButton onBack={onBack} /> : null}
      {detailPanelToggle}
    </>
  );
}

/** Спиннер и ошибка до шапки: закрытие панели остаётся на месте. */
export function DocumentDetailPending({
  onBack,
  detailPanelToggle,
  children,
}: {
  onBack?: () => void;
  detailPanelToggle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-full flex-1 items-center justify-center p-6">
      <div className="absolute top-4 left-4 z-10">
        <DocumentDetailClose onBack={onBack} detailPanelToggle={detailPanelToggle} />
      </div>
      {children}
    </div>
  );
}
