'use client';

import { CircleCheck, FunnelXmark } from '@gravity-ui/icons';
import type { SortDescriptor } from '@heroui/react';
import { Button, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useMemo } from 'react';

import { TableSkeleton } from '@/components/TableSkeleton';
import { TasksSortHeader } from '@/features/Tasks/TasksSortHeader';
import { TasksTableCell } from '@/features/Tasks/TasksTableCell';
import { defaultTasksFilters, useTasksPageUrl } from '@/features/Tasks/useTasksPageUrl';
import { useAppSelector } from '@/redux/hooks';
import { TASKS_PAGE_SIZE } from '@/types/features/tasks';
import type { TaskListItem, TasksSortColumn, TasksTableColumnId } from '@/types/features/tasks';

interface TableColumnDef {
  id: TasksTableColumnId;
  name: string;
  className: string;
  sortable?: boolean;
}

const TABLE_COLUMNS: readonly TableColumnDef[] = [
  { id: 'title', name: 'Название задачи', className: 'min-w-[220px]', sortable: true },
  { id: 'createdAt', name: 'Создана', className: 'min-w-[140px]', sortable: true },
  { id: 'completedAt', name: 'Выполнена', className: 'min-w-[150px]', sortable: true },
  { id: 'priority', name: 'Приоритет', className: 'min-w-[120px]', sortable: true },
  { id: 'assignee', name: 'Исполнитель', className: 'min-w-[160px]' },
  { id: 'project', name: 'Проект', className: 'min-w-[140px]' },
  { id: 'column', name: 'Колонка', className: 'min-w-[120px]' },
  { id: 'dueDate', name: 'Срок', className: 'min-w-[130px]' },
  { id: 'time', name: 'Время', className: 'min-w-[150px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[110px]' },
];

const SORTABLE_COLUMNS = new Set<string>(TABLE_COLUMNS.filter((column) => column.sortable).map((column) => column.id));

export interface TasksTableProps {
  items: TaskListItem[];
  loading: boolean;
  selectedCardId: number | null;
  onSelectItem: (item: TaskListItem) => void;
}

export function TasksTable({ items, loading, selectedCardId, onSelectItem }: TasksTableProps) {
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const filters = useAppSelector((state) => state.tasks.filters);
  const { setListUrl, setSortInUrl, sortFromUrl } = useTasksPageUrl(userId);

  const hasExtraFilters =
    Boolean(filters.search.trim()) ||
    Boolean(filters.projectId) ||
    Boolean(filters.priority) ||
    Boolean(filters.authorId) ||
    filters.assigneeId === 'all' ||
    filters.assigneeId === 'none' ||
    (Boolean(filters.assigneeId) && filters.assigneeId !== String(userId ?? '')) ||
    filters.completed !== 'false' ||
    filters.archived !== 'false' ||
    Boolean(filters.kind) ||
    Boolean(
      filters.dueFrom ||
        filters.dueTo ||
        filters.trackedFrom ||
        filters.trackedTo ||
        filters.createdFrom ||
        filters.createdTo ||
        filters.completedFrom ||
        filters.completedTo ||
        filters.archivedFrom ||
        filters.archivedTo,
    );

  const sortDescriptor = useMemo<SortDescriptor>(
    () => ({
      column: sortFromUrl.column,
      direction: sortFromUrl.order === 'asc' ? 'ascending' : 'descending',
    }),
    [sortFromUrl.column, sortFromUrl.order],
  );

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      if (!SORTABLE_COLUMNS.has(String(descriptor.column))) return;
      setSortInUrl({
        column: String(descriptor.column) as TasksSortColumn,
        order: descriptor.direction === 'ascending' ? 'asc' : 'desc',
      });
    },
    [setSortInUrl],
  );

  if (loading && items.length === 0) {
    return <TableSkeleton rows={TASKS_PAGE_SIZE} columns={TABLE_COLUMNS.length} />;
  }

  if (!loading && items.length === 0) {
    if (hasExtraFilters) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FunnelXmark className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Ничего не найдено</EmptyState.Title>
            <EmptyState.Description>
              По текущим фильтрам задач нет. Попробуйте изменить условия поиска.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button variant="secondary" size="sm" onPress={() => setListUrl(defaultTasksFilters(userId), 1)}>
              Сбросить фильтры
            </Button>
          </EmptyState.Content>
        </EmptyState>
      );
    }

    return (
      <EmptyState>
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <CircleCheck className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Нет задач</EmptyState.Title>
          <EmptyState.Description>
            В доступных проектах пока нет задач с этими условиями по умолчанию.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Table variant="primary">
      <Table.ScrollContainer>
        <Table.Content
          aria-label="Задачи"
          className="min-w-[1350px]"
          sortDescriptor={sortDescriptor}
          onSortChange={handleSortChange}
        >
          <Table.Header className="[&_th]:bg-surface-secondary" columns={[...TABLE_COLUMNS]}>
            {(column) => (
              <Table.Column
                id={column.id}
                isRowHeader={column.id === 'title'}
                className={column.className}
                allowsSorting={column.sortable === true}
              >
                {column.sortable
                  ? ({ sortDirection }) => (
                    <TasksSortHeader label={column.name} sortDirection={sortDirection} />
                  )
                  : column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = (item.parentId ?? item.id) === selectedCardId;
              const rowClassName = [
                'group cursor-pointer',
                isSelected ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7' : '',
                index === items.length - 1 ? '[&_td]:border-b-0' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className={rowClassName}
                  onAction={() => onSelectItem(item)}
                >
                  {TABLE_COLUMNS.map((column) => (
                    <Table.Cell key={column.id}>
                      <TasksTableCell columnId={column.id} item={item} />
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
