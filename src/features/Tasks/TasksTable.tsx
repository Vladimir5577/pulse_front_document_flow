'use client';

import { CircleCheck } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';

import { TasksTableCell } from '@/features/Tasks/TasksTableCell';
import type { TasksTableColumnId, TasksTableItem } from '@/types/features/tasks';

interface TableColumnDef {
  id: TasksTableColumnId;
  name: string;
  className: string;
}

const TABLE_COLUMNS: readonly TableColumnDef[] = [
  { id: 'title', name: 'Название задачи', className: 'min-w-[220px]' },
  { id: 'priority', name: 'Приоритет', className: 'min-w-[120px]' },
  { id: 'project', name: 'Проект', className: 'min-w-[140px]' },
  { id: 'column', name: 'Колонка', className: 'min-w-[120px]' },
  { id: 'dueDate', name: 'Срок', className: 'min-w-[130px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[110px]' },
];

export interface TasksTableProps {
  items: TasksTableItem[];
  loading: boolean;
  isClosed: boolean;
  selectedCardId: number | null;
  onSelectItem: (item: TasksTableItem) => void;
}

export function TasksTable({
  items,
  loading,
  isClosed,
  selectedCardId,
  onSelectItem,
}: TasksTableProps) {

  if (loading && items.length === 0) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <CircleCheck className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>
            {isClosed ? 'Нет выполненных задач' : 'Нет активных задач'}
          </EmptyState.Title>
          <EmptyState.Description>
            {isClosed
              ? 'Выполненные задачи и подзадачи, где вы исполнитель, появятся здесь.'
              : 'Когда вас назначат исполнителем задачи на одном из проектов, задачи появятся в этом списке.'}
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Table variant="primary">
      <Table.ScrollContainer>
        <Table.Content aria-label="Мои задачи" className="min-w-[960px]">
          <Table.Header columns={[...TABLE_COLUMNS]}>
            {(column) => (
              <Table.Column
                id={column.id}
                isRowHeader={column.id === 'title'}
                className={column.className}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = item.cardId === selectedCardId;
              const rowClassName = [
                'group cursor-pointer',
                isSelected ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7' : '',
                index === items.length - 1 ? '[&_td]:border-b-0' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <Table.Row
                  key={item.rowId}
                  id={item.rowId}
                  className={rowClassName}
                  onAction={() => onSelectItem(item)}
                >
                  {TABLE_COLUMNS.map((column) => (
                    <Table.Cell key={column.id}>
                      <TasksTableCell
                        columnId={column.id}
                        item={item}
                        isClosed={isClosed}
                      />
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
