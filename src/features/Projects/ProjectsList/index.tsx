'use client';

import { ArrowRotateRight, ListCheck } from '@gravity-ui/icons';
import { Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo } from 'react';
import type { SortDescriptor } from 'react-aria-components';

import { TableSkeleton } from '@/components/TableSkeleton';
import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from '@/config';
import { ProjectsListSearch } from '@/features/Projects/ProjectsList/ProjectsListSearch';
import { ProjectsListStatusSelect } from '@/features/Projects/ProjectsList/ProjectsListStatusSelect';
import {
  ProjectsListTableCell,
  type ProjectsListTableColumnId,
} from '@/features/Projects/ProjectsList/ProjectsListTableCell';
import {
  useProjectsListUrl,
  useProjectsListUrlSync,
} from '@/features/Projects/ProjectsList/useProjectsListUrl';
import { UsersTableSortColumnHeader } from '@/features/Users/UsersTableSortColumnHeader';
import { cn } from '@/lib/utils';
import { resetProjectsList } from '@/redux/projects/slices';
import { fetchProjectsList } from '@/redux/projects/thunks/list';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { ProjectsListOrder, ProjectsListOrderBy } from '@/types/features/projectsList';

interface ProjectsListProps {
  isReset?: boolean;
  className?: string;
}

type SortableColumnId = 'name' | 'createdAt' | 'membersCount' | 'boardsCount' | 'tasksCount';

const ORDER_BY_TO_COLUMN: Record<ProjectsListOrderBy, SortableColumnId> = {
  name: 'name',
  created_at: 'createdAt',
  members_count: 'membersCount',
  boards_count: 'boardsCount',
  tasks_count: 'tasksCount',
};

const COLUMN_TO_ORDER_BY: Record<SortableColumnId, ProjectsListOrderBy> = {
  name: 'name',
  createdAt: 'created_at',
  membersCount: 'members_count',
  boardsCount: 'boards_count',
  tasksCount: 'tasks_count',
};

interface TableColumnDef {
  id: ProjectsListTableColumnId;
  name: string;
  className: string;
  sortable?: boolean;
}

const TABLE_COLUMNS: readonly TableColumnDef[] = [
  { id: 'id', name: 'ID', className: 'w-[72px]' },
  { id: 'name', name: 'Название', className: 'min-w-[180px]', sortable: true },
  { id: 'owner', name: 'Владелец', className: 'min-w-[160px]' },
  { id: 'membersCount', name: 'Участники', className: 'w-[110px]', sortable: true },
  { id: 'boardsCount', name: 'Доски', className: 'w-[90px]', sortable: true },
  { id: 'tasksCount', name: 'Задачи', className: 'w-[90px]', sortable: true },
  { id: 'createdAt', name: 'Создан', className: 'min-w-[150px]', sortable: true },
  { id: 'status', name: 'Статус', className: 'min-w-[120px]' },
];

export default function ProjectsList({ isReset, className }: ProjectsListProps = {}) {
  const dispatch = useAppDispatch();
  const { applyQuery } = useProjectsListUrl();
  useProjectsListUrlSync();
  const { items, pagination, search, status, page, orderBy, order, loading, error } = useAppSelector(
    (state) => state.projects.list,
  );

  useEffect(() => {
    return () => {
      if (isReset) {
        dispatch(resetProjectsList());
      }
    };
  }, [dispatch, isReset]);

  const totalPages = pagination?.totalPages ?? 1;
  const currentPage = pagination?.currentPage ?? page;
  const totalItems = pagination?.total ?? 0;
  const itemsPerPage = pagination?.limit ?? 10;
  const hasSearch = search.trim().length > 0;
  const hasStatusFilter = status !== 'active';
  const hasCustomSort = orderBy !== 'created_at' || order !== 'DESC';
  const hasActiveFilters = hasSearch || hasStatusFilter;
  const canReset = hasActiveFilters || hasCustomSort;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      applyQuery({ page: nextPage });
    },
    [applyQuery],
  );

  const handleResetAll = useCallback(() => {
    applyQuery({
      search: '',
      status: 'active',
      page: DEFAULT_PAGE,
      orderBy: 'created_at',
      order: 'DESC',
    });
  }, [applyQuery]);

  const handleRefresh = useCallback(() => {
    void dispatch(fetchProjectsList());
  }, [dispatch]);

  const sortDescriptor = useMemo<SortDescriptor>(
    () => ({
      column: ORDER_BY_TO_COLUMN[orderBy],
      direction: order === 'DESC' ? 'descending' : 'ascending',
    }),
    [order, orderBy],
  );

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      const columnId = String(descriptor.column) as SortableColumnId;
      const nextOrderBy = COLUMN_TO_ORDER_BY[columnId];
      if (!nextOrderBy) {
        return;
      }

      const nextOrder: ProjectsListOrder = descriptor.direction === 'descending' ? 'DESC' : 'ASC';
      applyQuery({ orderBy: nextOrderBy, order: nextOrder, page: DEFAULT_PAGE });
    },
    [applyQuery],
  );

  const renderTableBody = () => {
    if (loading && items.length === 0) {
      return <TableSkeleton rows={DEFAULT_PAGE_SIZE} columns={TABLE_COLUMNS.length} />;
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ListCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasActiveFilters ? 'Проекты не найдены' : 'Проектов пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasActiveFilters
                ? 'Попробуйте изменить запрос или сбросить фильтры.'
                : 'Список проектов появится здесь после создания.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Проекты"
            className="min-w-[1100px]"
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => {
                const sortable = column.sortable === true;

                return (
                  <Table.Column
                    id={column.id}
                    isRowHeader={column.id === 'name'}
                    allowsSorting={sortable}
                    className={column.className}
                  >
                    {sortable
                      ? ({ sortDirection }) => (
                        <UsersTableSortColumnHeader label={column.name} sortDirection={sortDirection} />
                      )
                      : column.name}
                  </Table.Column>
                );
              }}
            </Table.Header>
            <Table.Body>
              {items.map((project, index) => (
                <Table.Row
                  key={project.id}
                  id={String(project.id)}
                  className={index === items.length - 1 ? '[&_td]:border-b-0' : undefined}
                >
                  {TABLE_COLUMNS.map((column) => (
                    <Table.Cell key={column.id}>
                      <ProjectsListTableCell columnId={column.id} project={project} />
                    </Table.Cell>
                  ))}
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  };

  return (
    <div className={cn('p-2 md:p-6', className)}>
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
            <div className="w-full min-w-0 sm:w-72">
              <ProjectsListSearch />
            </div>
            <ProjectsListStatusSelect className="w-full sm:w-[180px]" />
            <ButtonIcon
              label="Сбросить все фильтры"
              size="md"
              variant="secondary"
              isPending={loading}
              onPress={canReset ? handleResetAll : handleRefresh}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
          </div>

          <Widget.Description className="shrink-0">Всего проектов: {totalItems}</Widget.Description>
        </Widget.Header>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {error}
          </div>
        ) : null}

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTableBody()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );
}
