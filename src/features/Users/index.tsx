'use client';

import { Person } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo } from 'react';
import type { SortDescriptor } from 'react-aria-components';

import { Pagination } from '@/components/Pagination';
import { DEFAULT_PAGE } from '@/config';
import { UsersOrganizationSelect } from '@/features/Users/UsersOrganizationSelect';
import { UsersSearch } from '@/features/Users/UsersSearch';
import { UsersTableCell, type UsersTableColumnId } from '@/features/Users/UsersTableCell';
import { UsersTableSortColumnHeader } from '@/features/Users/UsersTableSortColumnHeader';
import { cn } from '@/lib/utils';
import { fetchUsersList, fetchUsersRolesList } from '@/redux/users/usersThunk';
import { resetUsersList, setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { UserListItem, UsersOrder, UsersOrderBy } from '@/types/features/users';

interface UsersProps {
  onUserClick?: (user: UserListItem) => void;
  isReset?: boolean;
  className?: string;
  excludeColumns?: UsersTableColumnId[];
}

type SortableColumnId = 'lastname' | 'createdAt' | 'lastSeenAt';

const ORDER_BY_TO_COLUMN: Record<UsersOrderBy, SortableColumnId> = {
  lastname: 'lastname',
  created_at: 'createdAt',
  last_seen_at: 'lastSeenAt',
};

const COLUMN_TO_ORDER_BY: Record<SortableColumnId, UsersOrderBy> = {
  lastname: 'lastname',
  createdAt: 'created_at',
  lastSeenAt: 'last_seen_at',
};

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px]' },
  { id: 'lastname', name: 'Фамилия', className: 'min-w-[120px]', sortable: true },
  { id: 'firstname', name: 'Имя', className: 'min-w-[100px]' },
  { id: 'patronymic', name: 'Отчество', className: 'min-w-[100px]' },
  { id: 'login', name: 'Логин', className: 'min-w-[100px]' },
  { id: 'phone', name: 'Телефон', className: 'min-w-[120px]' },
  { id: 'profession', name: 'Должность', className: 'min-w-[140px]' },
  // { id: 'createdAt', name: 'Регистрации', className: 'min-w-[150px]', sortable: true },
  { id: 'lastSeenAt', name: 'Онлайн', className: 'min-w-[150px]', sortable: true },
  { id: 'status', name: 'Статус', className: 'min-w-[140px]' },
] as const;

export default function Users({
  onUserClick,
  isReset,
  className,
  excludeColumns = [],
}: UsersProps = {}) {
  const dispatch = useAppDispatch();
  const { items, pagination, search, organizationId, page, orderBy, order, loading, error } = useAppSelector(
    (state) => state.users,
  );
  const canViewLogin = useAppSelector((state) => state.auth.user?.roles.includes('ROLE_MANAGER') ?? false);

  const excludedColumnSet = useMemo(() => new Set(excludeColumns), [excludeColumns]);

  const visibleColumns = useMemo(
    () =>
      TABLE_COLUMNS.filter((column) => {
        if (column.id === 'login' && !canViewLogin) {
          return false;
        }

        return !excludedColumnSet.has(column.id);
      }),
    [canViewLogin, excludedColumnSet],
  );

  useEffect(() => {
    if (isReset) {
      dispatch(resetUsersList());
    }

    void dispatch(fetchUsersList());
    void dispatch(fetchUsersRolesList());

    return () => {
      if (isReset) {
        dispatch(resetUsersList());
      }
    };
  }, [dispatch, isReset]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasSearch = search.trim().length > 0;
  const hasOrganizationFilter = organizationId !== null;
  const hasActiveFilters = hasSearch || hasOrganizationFilter;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setUsersQuery({ page: nextPage }));
      void dispatch(fetchUsersList({ page: nextPage }));
    },
    [dispatch],
  );

  const sortDescriptor = useMemo<SortDescriptor>(() => {
    const column = ORDER_BY_TO_COLUMN[orderBy];
    const direction = order === 'DESC' ? 'descending' : 'ascending';

    if (excludedColumnSet.has(column)) {
      return { column: 'lastname', direction };
    }

    return { column, direction };
  }, [excludedColumnSet, order, orderBy]);

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      const columnId = String(descriptor.column) as SortableColumnId;
      const nextOrderBy = COLUMN_TO_ORDER_BY[columnId];
      if (!nextOrderBy) {
        return;
      }

      const nextOrder: UsersOrder = descriptor.direction === 'descending' ? 'DESC' : 'ASC';

      dispatch(setUsersQuery({ orderBy: nextOrderBy, order: nextOrder, page: DEFAULT_PAGE }));
      void dispatch(fetchUsersList({ orderBy: nextOrderBy, order: nextOrder, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const renderTableBody = () => {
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
              <Person className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasActiveFilters ? 'Пользователи не найдены' : 'Пользователей пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasActiveFilters
                ? 'Попробуйте изменить запрос или сбросить фильтры.'
                : 'Список пользователей появится здесь после добавления записей.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Пользователи"
            className={visibleColumns.length <= 6 ? 'min-w-[800px]' : 'min-w-[1200px]'}
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header columns={[...visibleColumns]}>
              {(column) => {
                const sortable = 'sortable' in column;

                return (
                  <Table.Column
                    id={column.id}
                    isRowHeader={column.id === 'lastname'}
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
              {items.map((user, index) => (
                <Table.Row
                  key={user.id}
                  id={String(user.id)}
                  className={`${onUserClick ? 'cursor-pointer' : ''}${index === items.length - 1 ? ' [&_td]:border-b-0' : ''}`}
                  onAction={onUserClick ? () => onUserClick(user) : undefined}
                >
                  {visibleColumns.map((column) => (
                    <Table.Cell key={column.id}>
                      <UsersTableCell columnId={column.id} user={user} />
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
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Widget.Description className="shrink-0">
            Всего пользователей: {totalItems}
          </Widget.Description>

          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-end lg:w-auto lg:shrink-0">
            <UsersOrganizationSelect className="w-full sm:min-w-[200px] sm:max-w-[280px]" />
            <UsersSearch className="w-full sm:min-w-[280px] sm:max-w-md" />
          </div>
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
