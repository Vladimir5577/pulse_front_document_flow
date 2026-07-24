'use client';

import { Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { DocumentStatusChip } from './DocumentStatusChip';
import { fmt, formatDateTime, formatDocumentDeadline } from './documentDetailUtils';

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-y-0.5 border-b border-default/20 py-2 text-sm last:border-b-0 sm:grid-cols-[minmax(100px,140px)_1fr] sm:gap-x-3">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

type DocumentInfoSectionProps = {
  document: DocumentListItemDto;
};

export function DocumentInfoSection({ document }: DocumentInfoSectionProps) {
  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Основной</Widget.Title>
      </Widget.Header>
      <Widget.Content className="!overflow-visible">
        <InfoRow label="Название" value={fmt(document.name)} />
        <InfoRow label="Тип документа" value={fmt(document.documentType?.name)} />
        <InfoRow
          label="Организация"
          value={fmt(document.organization?.path ?? document.organization?.name)}
        />
        <InfoRow
          label="Статус"
          value={
            <DocumentStatusChip status={document.status} statusLabel={document.statusLabel} />
          }
        />
        <InfoRow label="Дата создания" value={formatDateTime(document.createdAt)} />
        <InfoRow label="Дата обновления" value={formatDateTime(document.updatedAt)} />
        <InfoRow label="Срок выполнения" value={formatDocumentDeadline(document.deadline)} />
        <InfoRow label="Создал" value={fmt(document.createdBy?.fullName)} />
        <InfoRow label="Описание" value={fmt(document.description)} />
      </Widget.Content>
    </Widget>
  );
}
