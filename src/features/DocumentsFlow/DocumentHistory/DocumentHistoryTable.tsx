'use client';

import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';

import type { DocumentHistoryItemDto } from '@/types/features/documentsFlow';

import { DocumentStatusChip } from '../DocumentDetail/DocumentStatusChip';
import { fmt } from '../DocumentDetail/documentDetailUtils';
import { formatDocumentHistoryDateTime } from './documentHistoryUtils';

type DocumentHistoryTableProps = {
  items: DocumentHistoryItemDto[];
};

function HistoryMetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
      <span className="text-muted shrink-0 text-xs font-medium sm:w-28">{label}</span>
      <div className="min-w-0 text-sm">{children}</div>
    </div>
  );
}

export function DocumentHistoryTable({ items }: DocumentHistoryTableProps) {
  if (items.length === 0) {
    return (
      <EmptyState className="py-8">
        <EmptyState.Title>История пуста</EmptyState.Title>
        <EmptyState.Description>
          История изменений по этому документу для данного пользователя пока пуста.
        </EmptyState.Description>
      </EmptyState>
    );
  }

  return (
    <Widget className="w-full min-w-0">
      <Widget.Header>
        <Widget.Title>События ({items.length})</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-3 !overflow-visible">
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="border-border bg-default/20 flex flex-col gap-2 rounded-xl border p-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-foreground text-sm font-medium break-words">
                  {fmt(item.action)}
                </p>
                <time className="text-muted shrink-0 text-xs tabular-nums">
                  {formatDocumentHistoryDateTime(item.createdAt)}
                </time>
              </div>

              <HistoryMetaRow label="Кто изменил">
                <span className="text-foreground break-words">
                  {fmt(item.changedBy?.fullName)}
                </span>
              </HistoryMetaRow>

              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                <HistoryMetaRow label="Был статус">
                  <DocumentStatusChip
                    status={item.oldStatus}
                    statusLabel={item.oldStatusLabel}
                  />
                </HistoryMetaRow>
                <HistoryMetaRow label="Стал статус">
                  <DocumentStatusChip
                    status={item.newStatus}
                    statusLabel={item.newStatusLabel}
                  />
                </HistoryMetaRow>
              </div>
            </li>
          ))}
        </ul>
      </Widget.Content>
    </Widget>
  );
}
