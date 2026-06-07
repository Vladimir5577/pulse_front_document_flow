'use client';

import { Chip } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { resolveDocumentStatusChipColor } from './documentStatusColors';
import { fmt, formatDateTime, formatDocumentDeadline } from './documentDetailUtils';

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(140px,180px)_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
      <span className="text-muted font-medium">{label}</span>
      <span className="text-foreground break-words">{value}</span>
    </div>
  );
}

type DocumentInfoSectionProps = {
  document: DocumentListItemDto;
};

export function DocumentInfoSection({ document }: DocumentInfoSectionProps) {
  const statusColor = resolveDocumentStatusChipColor(document.status, document.statusLabel);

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
        <div className="grid grid-cols-[minmax(140px,180px)_1fr] gap-x-3 border-b border-default/20 py-2 text-sm last:border-b-0">
          <span className="text-muted font-medium">Статус</span>
          <span>
            {document.statusLabel ? (
              <Chip color={statusColor} size="sm" variant="soft">
                {document.statusLabel}
              </Chip>
            ) : (
              '—'
            )}
          </span>
        </div>
        <InfoRow label="Дата создания" value={formatDateTime(document.createdAt)} />
        <InfoRow label="Дата обновления" value={formatDateTime(document.updatedAt)} />
        <InfoRow label="Срок выполнения" value={formatDocumentDeadline(document.deadline)} />
        <InfoRow label="Создал" value={fmt(document.createdBy?.fullName)} />
        <InfoRow label="Описание" value={fmt(document.description)} />
      </Widget.Content>
    </Widget>
  );
}
