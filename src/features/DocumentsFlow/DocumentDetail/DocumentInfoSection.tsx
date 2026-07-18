'use client';

import { Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import {
  fmt,
  formatDateTime,
  formatDocumentDeadline,
  isDocumentOverdue,
} from './documentDetailUtils';

function InfoRow({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(100px,140px)_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
      <span className="text-muted font-medium">{label}</span>
      <span className={cn('text-foreground break-words', valueClassName)}>{value}</span>
    </div>
  );
}

type DocumentInfoSectionProps = {
  document: DocumentListItemDto;
};

/** Карточка «Детали»: метаданные документа без дублирования заголовка и статуса. */
export function DocumentInfoSection({ document }: DocumentInfoSectionProps) {
  const overdue = isDocumentOverdue(document.deadline, document.status);

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Детали</Widget.Title>
      </Widget.Header>
      <Widget.Content className="!overflow-visible">
        <InfoRow label="Тип" value={fmt(document.documentType?.name)} />
        <InfoRow
          label="Организация"
          value={fmt(document.organization?.path ?? document.organization?.name)}
        />
        <InfoRow label="Создал" value={fmt(document.createdBy?.fullName)} />
        <InfoRow label="Создан" value={formatDateTime(document.createdAt)} />
        <InfoRow label="Обновлён" value={formatDateTime(document.updatedAt)} />
        <InfoRow
          label="Срок"
          value={
            overdue
              ? `${formatDocumentDeadline(document.deadline)} · просрочен`
              : formatDocumentDeadline(document.deadline)
          }
          valueClassName={overdue ? 'text-danger font-medium' : undefined}
        />
      </Widget.Content>
    </Widget>
  );
}
