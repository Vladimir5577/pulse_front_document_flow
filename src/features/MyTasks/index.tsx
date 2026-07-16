'use client';

import { BarsAscendingAlignLeft, Calendar, Check, CircleCheck, Comment } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Chip, Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { resolveColor } from '@/features/Projects/utils/columnColor';
import { formatDateHumanized, cn } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { myTasksCompletedFilterChanged } from '@/redux/myTasks/myTasksSlice';
import { fetchMyTasks } from '@/redux/myTasks/myTasksThunk';
import type { MyTaskItem, MyTasksCompletedFilter } from '@/types/features/myTasks';

const TABLE_COLUMNS = [
  { id: 'title', name: 'Задача', className: 'min-w-[220px]' },
  { id: 'project', name: 'Проект', className: 'min-w-[140px] hidden md:table-cell' },
  { id: 'column', name: 'Колонка', className: 'min-w-[110px] hidden sm:table-cell' },
  { id: 'dueDate', name: 'Срок', className: 'min-w-[110px] hidden lg:table-cell' },
  { id: 'priority', name: 'Приоритет', className: 'min-w-[100px] hidden xl:table-cell' },
  { id: 'meta', name: '', className: 'w-[1%] text-end' },
] as const;

const FILTER_OPTIONS: { value: MyTasksCompletedFilter; label: string }[] = [
  { value: 'open', label: 'Активные' },
  { value: 'done', label: 'Выполненные' },
  { value: 'all', label: 'Все' },
];

const DUE_DATE_WARNING_MS = 3 * 24 * 60 * 60 * 1000;

function getDueDateClassName(iso: string | null, isCompleted: boolean): string {
  if (!iso || isCompleted) return 'text-muted';
  const due = new Date(iso);
  if (Number.isNaN(due.getTime())) return 'text-muted';
  const msLeft = due.getTime() - Date.now();
  if (msLeft < 0) return 'text-danger font-semibold';
  if (msLeft <= DUE_DATE_WARNING_MS) return 'text-warning font-medium';
  return 'text-muted';
}

function priorityLabel(priority: string | null): string | null {
  if (!priority) return null;
  const label = i18n(priority);
  return label || priority;
}

function TaskLabels({ labels }: { labels: MyTaskItem['labels'] }) {
  if (!labels.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {labels.map((label) => (
        <span
          key={label.id}
          className="inline-flex max-w-[9rem] truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
          style={{ backgroundColor: resolveColor(label.color) }}
          title={label.name}
        >
          {label.name}
        </span>
      ))}
    </div>
  );
}

export default function MyTasks() {
  const dispatch = useAppDispatch();
  const { items, page, pageSize, total, completedFilter, loading, error } = useAppSelector(
    (state) => state.myTasks,
  );

  useEffect(() => {
    void dispatch(fetchMyTasks());
  }, [dispatch]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchMyTasks({ page: nextPage }));
    },
    [dispatch],
  );

  const handleFilterChange = useCallback(
    (value: Key | null) => {
      if (value === null) return;
      const next = String(value) as MyTasksCompletedFilter;
      if (next === completedFilter) return;
      if (next !== 'open' && next !== 'done' && next !== 'all') return;
      dispatch(myTasksCompletedFilterChanged(next));
      void dispatch(fetchMyTasks({ page: 1, completedFilter: next }));
    },
    [completedFilter, dispatch],
  );

  const emptyTitle = useMemo(() => {
    if (completedFilter === 'done') return 'Нет выполненных задач';
    if (completedFilter === 'open') return 'Нет активных задач';
    return 'Нет назначенных задач';
  }, [completedFilter]);

  const emptyDescription = useMemo(() => {
    if (completedFilter === 'done') {
      return 'Выполненные задачи, где вы исполнитель, появятся здесь.';
    }
    if (completedFilter === 'open') {
      return 'Когда вас назначат исполнителем на доске, задачи появятся в этом списке.';
    }
    return 'Задачи из всех проектов, где вы указаны исполнителем.';
  }, [completedFilter]);

  const content = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState className="py-12">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <CircleCheck className="size-8 text-muted" />
            </EmptyState.Media>
            <EmptyState.Title>{emptyTitle}</EmptyState.Title>
            <EmptyState.Description>{emptyDescription}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Мои задачи">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'title'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body items={items}>
          {(task) => {
            const isCompleted = task.completedAt != null;
            const href = task.href || `/projects/${task.projectId}?board=${task.boardId}&task=${task.id}`;
            const prio = priorityLabel(task.priority);

            return (
              <Table.Row id={String(task.id)} className={cn(isCompleted && 'opacity-60')}>
                <Table.Cell className="align-top">
                  <Link href={href} className="group block min-w-0">
                    <div className="flex items-start gap-2">
                      {isCompleted ? (
                        <Check className="mt-0.5 size-4 shrink-0 text-success" />
                      ) : null}
                      <div className="min-w-0">
                        <span className="text-sm font-medium text-foreground group-hover:text-accent group-hover:underline">
                          {task.title}
                        </span>
                        <TaskLabels labels={task.labels} />
                        <p className="mt-1 text-xs text-muted md:hidden">
                          {task.projectName}
                          {task.columnTitle ? ` · ${task.columnTitle}` : ''}
                        </p>
                      </div>
                    </div>
                  </Link>
                </Table.Cell>
                <Table.Cell className="hidden align-top text-sm text-muted-foreground md:table-cell">
                  <Link
                    href={`/projects/${task.projectId}?board=${task.boardId}`}
                    className="hover:text-accent hover:underline"
                  >
                    {task.projectName}
                  </Link>
                  {task.boardTitle ? (
                    <span className="mt-0.5 block text-xs text-muted">{task.boardTitle}</span>
                  ) : null}
                </Table.Cell>
                <Table.Cell className="hidden align-top text-sm text-muted-foreground sm:table-cell">
                  {task.columnTitle || '—'}
                </Table.Cell>
                <Table.Cell
                  className={cn(
                    'hidden align-top text-sm lg:table-cell',
                    getDueDateClassName(task.dueDate, isCompleted),
                  )}
                >
                  {task.dueDate ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5 shrink-0" />
                      {formatDateHumanized(task.dueDate)}
                    </span>
                  ) : (
                    '—'
                  )}
                </Table.Cell>
                <Table.Cell className="hidden align-top xl:table-cell">
                  {prio ? (
                    <Chip size="sm" variant="secondary">
                      {prio}
                    </Chip>
                  ) : (
                    <span className="text-sm text-muted">—</span>
                  )}
                </Table.Cell>
                <Table.Cell className="align-top text-end">
                  <div className="flex items-center justify-end gap-2 text-xs text-muted">
                    {task.checklistTotal > 0 ? (
                      <span className="inline-flex items-center gap-0.5" title="Чек-лист">
                        <BarsAscendingAlignLeft className="size-3.5" />
                        {task.checklistDone}/{task.checklistTotal}
                      </span>
                    ) : null}
                    {task.commentsCount > 0 ? (
                      <span className="inline-flex items-center gap-0.5" title="Комментарии">
                        <Comment className="size-3.5" />
                        {task.commentsCount}
                      </span>
                    ) : null}
                  </div>
                </Table.Cell>
              </Table.Row>
            );
          }}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Widget.Description>
            Задачи Kanban, где вы назначены исполнителем
            {total > 0 ? ` · всего ${total}` : ''}
          </Widget.Description>
          <Select
            className="w-full sm:w-48"
            value={completedFilter}
            onChange={handleFilterChange}
            aria-label="Фильтр задач"
          >
            <Label className="sr-only">Статус</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {FILTER_OPTIONS.map((option) => (
                  <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
                    {option.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </Widget.Header>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {error}
          </div>
        ) : null}

        <Widget.Content className="p-0">{content()}</Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );
}
