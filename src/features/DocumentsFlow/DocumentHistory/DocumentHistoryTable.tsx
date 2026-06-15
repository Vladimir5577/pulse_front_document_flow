'use client';

import { Chip, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';

import type { DocumentHistoryItemDto } from '@/types/features/documentsFlow';

import { resolveDocumentStatusChipColor } from '../DocumentDetail/documentStatusColors';
import { fmt } from '../DocumentDetail/documentDetailUtils';
import { formatDocumentHistoryDateTime } from './documentHistoryUtils';

const TABLE_COLUMNS = [
  { id: 'createdAt', name: 'Дата и время', className: 'min-w-[140px]' },
  { id: 'action', name: 'Действие', className: 'min-w-[200px]' },
  { id: 'changedBy', name: 'Кто изменил', className: 'min-w-[160px]' },
  { id: 'oldStatus', name: 'Был статус', className: 'min-w-[120px]' },
  { id: 'newStatus', name: 'Стал статус', className: 'min-w-[120px]' },
] as const;

type DocumentHistoryTableProps = {
  items: DocumentHistoryItemDto[];
};

function StatusChip({
  status,
  statusLabel,
}: {
  status?: string | null;
  statusLabel?: string | null;
}) {
  if (!statusLabel) {
    return <span className="text-muted text-sm">—</span>;
  }

  return (
    <Chip color={resolveDocumentStatusChipColor(status, statusLabel)} size="sm" variant="soft">
      {statusLabel}
    </Chip>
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
    <Widget className="w-full">
      <Widget.Content className="!overflow-visible p-0">
        <Table aria-label="История документа" className="w-full">
          <Table.ScrollContainer>
            <Table.Content>
              <Table.Header>
                {TABLE_COLUMNS.map((column) => (
                  <Table.Column key={column.id} className={column.className} id={column.id}>
                    {column.name}
                  </Table.Column>
                ))}
              </Table.Header>
              <Table.Body items={items}>
                {(item) => (
                  <Table.Row id={String(item.id)}>
                    <Table.Cell>{formatDocumentHistoryDateTime(item.createdAt)}</Table.Cell>
                    <Table.Cell>{fmt(item.action)}</Table.Cell>
                    <Table.Cell>{fmt(item.changedBy?.fullName)}</Table.Cell>
                    <Table.Cell>
                      <StatusChip status={item.oldStatus} statusLabel={item.oldStatusLabel} />
                    </Table.Cell>
                    <Table.Cell>
                      <StatusChip status={item.newStatus} statusLabel={item.newStatusLabel} />
                    </Table.Cell>
                  </Table.Row>
                )}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </Widget.Content>
    </Widget>
  );
}
