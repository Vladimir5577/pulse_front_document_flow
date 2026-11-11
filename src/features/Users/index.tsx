'use client';

import { Person } from '@gravity-ui/icons';
import { Checkbox, Spinner, Table, type Key, type Selection } from '@heroui/react';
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

const SELECTION_COLUMN_ID = '__selection';

interface UsersProps {
  onUserClick?: (user: UserListItem) => void;
  isReset?: boolean;
  className?: string;
  excludeColumns?: UsersTableColumnId[];
  /** При `multiple` показывается колонка чекбоксов для мультивыбора. */
  selectionMode?: 'none' | 'multiple';
  /** Идентификаторы выбранных пользователей (могут находиться на других страницах). */
  selectedUserIds?: ReadonlySet<number>;
  /** Вызывается при отметке/снятии отметки с отдельного пользователя. */
  onToggleUser?: (user: UserListItem, isSelected: boolean) => void;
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

interface TableColumnDef {
  id: string;
  name: string;
  className: string;
  sortable?: boolean;
}

const TABLE_COLUMNS: readonly TableColumnDef[] = [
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
];

export default function Users({
  onUserClick,
  isReset,
  className,
  excludeColumns = [],
  selectionMode = 'none',
  selectedUserIds,
  onToggleUser,
}: UsersProps = {}) {
  const dispatch = useAppDispatch();
  const { items, pagination, search, organizationId, page, orderBy, order, loading, error } = useAppSelector(
    (state) => state.users,
  );
  const canViewLogin = useAppSelector((state) => state.auth.user?.roles.includes('ROLE_MANAGER') ?? false);

  const isSelectable = selectionMode === 'multiple';

  const excludedColumnSet = useMemo(() => new Set(excludeColumns), [excludeColumns]);

  const visibleColumns = useMemo<TableColumnDef[]>(() => {
    const base = TABLE_COLUMNS.filter((column) => {
      if (column.id === 'login' && !canViewLogin) {
        return false;
      }

      return !excludedColumnSet.has(column.id as UsersTableColumnId);
    });

    if (isSelectable) {
      return [{ id: SELECTION_COLUMN_ID, name: '', className: 'w-10 pr-0' }, ...base];
    }

    return base;
  }, [canViewLogin, excludedColumnSet, isSelectable]);

  const visibleUserIds = useMemo(() => new Set(items.map((user) => user.id)), [items]);

  const tableSelection = useMemo<Selection>(() => {
    if (!isSelectable) {
      return new Set<Key>();
    }

    const keys = new Set<Key>();
    if (selectedUserIds) {
      for (const id of selectedUserIds) {
        if (visibleUserIds.has(id)) {
          keys.add(String(id));
        }
      }
    }

    return keys;
  }, [isSelectable, selectedUserIds, visibleUserIds]);

  const handleTableSelectionChange = useCallback(
    (nextSelection: Selection) => {
      if (!isSelectable || !onToggleUser) {
        return;
      }

      const nextIds =
        nextSelection === 'all'
          ? new Set(items.map((user) => user.id))
          : new Set(Array.from(nextSelection as Iterable<Key>).map((key) => Number(key)));

      const prevVisibleIds = new Set<number>();
      if (selectedUserIds) {
        for (const id of selectedUserIds) {
          if (visibleUserIds.has(id)) {
            prevVisibleIds.add(id);
          }
        }
      }

      for (const user of items) {
        const wasSelected = prevVisibleIds.has(user.id);
        const isSelected = nextIds.has(user.id);

        if (wasSelected !== isSelected) {
          onToggleUser(user, isSelected);
        }
      }
    },
    [isSelectable, items, onToggleUser, selectedUserIds, visibleUserIds],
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

    if (excludedColumnSet.has(column as UsersTableColumnId)) {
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
            {...(isSelectable
              ? {
                selectionMode: 'multiple' as const,
                selectedKeys: tableSelection,
                onSelectionChange: handleTableSelectionChange,
              }
              : {})}
          >
            <Table.Header columns={visibleColumns}>
              {(column) => {
                if (column.id === SELECTION_COLUMN_ID) {
                  return (
                    <Table.Column id={SELECTION_COLUMN_ID} className={column.className}>
                      <Checkbox aria-label="Выбрать всех на странице" slot="selection" variant="secondary">
                        <Checkbox.Content>
                          <Checkbox.Control>
                            <Checkbox.Indicator />
                          </Checkbox.Control>
                        </Checkbox.Content>
                      </Checkbox>
                    </Table.Column>
                  );
                }

                const sortable = column.sortable === true;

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
              {items.map((user, index) => {
                const rowClassName = [
                  onUserClick && !isSelectable ? 'cursor-pointer' : '',
                  index === items.length - 1 ? '[&_td]:border-b-0' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <Table.Row
                    key={user.id}
                    id={String(user.id)}
                    className={rowClassName || undefined}
                    onAction={onUserClick && !isSelectable ? () => onUserClick(user) : undefined}
                  >
                    {visibleColumns.map((column) => {
                      if (column.id === SELECTION_COLUMN_ID) {
                        return (
                          <Table.Cell key={column.id} className="pr-0">
                            <Checkbox
                              aria-label={`Выбрать ${user.lastname} ${user.firstname}`.trim()}
                              slot="selection"
                              variant="secondary"
                            >
                              <Checkbox.Content>
                                <Checkbox.Control>
                                  <Checkbox.Indicator />
                                </Checkbox.Control>
                              </Checkbox.Content>
                            </Checkbox>
                          </Table.Cell>
                        );
                      }

                      return (
                        <Table.Cell key={column.id}>
                          <UsersTableCell columnId={column.id as UsersTableColumnId} user={user} />
                        </Table.Cell>
                      );
                    })}
                  </Table.Row>
                );
              })}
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
          <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-1 sm:flex-row sm:items-center">
            <UsersSearch className="w-full sm:w-auto sm:min-w-48 sm:max-w-md sm:flex-1" />
            <UsersOrganizationSelect className="w-full sm:w-56 sm:shrink-0" />
          </div>

          <Widget.Description className="shrink-0 self-end whitespace-nowrap sm:self-auto">
            Всего пользователей: {totalItems}
          </Widget.Description>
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
