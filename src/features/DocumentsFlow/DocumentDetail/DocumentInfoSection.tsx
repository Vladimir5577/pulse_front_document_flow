'use client';

import { ChevronDown } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import type { DocumentListItemDto } from '@/types/features/documentsFlow';

import { DocumentStatusChip } from './DocumentStatusChip';
import {
  documentDeadlineClassName,
  fmt,
  formatDateTime,
  formatDocumentDeadline,
} from './documentDetailUtils';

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
  /** Свёрнуто по умолчанию — удобно рядом с чатом. */
  collapsible?: boolean;
  defaultExpanded?: boolean;
  /** Управляемый режим (аккордеон «Реквизиты»). */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
};

export function DocumentInfoSection({
  document,
  collapsible = false,
  defaultExpanded = true,
  expanded: expandedProp,
  onExpandedChange,
}: DocumentInfoSectionProps) {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const expanded = expandedProp ?? internalExpanded;

  const setExpanded = (next: boolean | ((value: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(expanded) : next;
    if (expandedProp === undefined) setInternalExpanded(value);
    onExpandedChange?.(value);
  };

  const body = (
    <>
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
      <InfoRow
        label="Срок выполнения"
        value={
          <span className={documentDeadlineClassName(document.deadline, document.status)}>
            {formatDocumentDeadline(document.deadline)}
          </span>
        }
      />
      <InfoRow label="Создал" value={fmt(document.createdBy?.fullName)} />
      <InfoRow label="Описание" value={fmt(document.description)} />
    </>
  );

  if (!collapsible) {
    return (
      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Основной</Widget.Title>
        </Widget.Header>
        <Widget.Content className="!overflow-visible">{body}</Widget.Content>
      </Widget>
    );
  }

  return (
    <div className="border-border bg-default/50 w-full overflow-hidden rounded-xl border">
      <Button
        className={cn(
          'flex h-auto w-full items-center justify-between gap-2 px-3 py-2.5',
          expanded ? 'rounded-none' : 'rounded-xl',
        )}
        variant="ghost"
        onPress={() => setExpanded((value) => !value)}
      >
        <span className="text-foreground text-sm font-medium">Реквизиты</span>
        <ChevronDown
          className={cn(
            'text-muted size-4 shrink-0 transition-transform',
            expanded ? 'rotate-180' : '',
          )}
        />
      </Button>
      {expanded ? <div className="border-border border-t px-3 pb-2">{body}</div> : null}
    </div>
  );
}
