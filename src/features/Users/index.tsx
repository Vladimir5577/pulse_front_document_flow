'use client';

import { Person } from '@gravity-ui/icons';
import { Chip, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { UsersOrganizationSelect } from '@/features/Users/UsersOrganizationSelect';
import { UsersSearch } from '@/features/Users/UsersSearch';
import { cn } from '@/lib/utils';
import { fetchUsersList, fetchUsersRolesList } from '@/redux/users/usersThunk';
import { resetUsersList, setUsersQuery } from '@/redux/users/usersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { UserListItem } from '@/types/features/users';

interface UsersProps {
  onUserClick?: (user: UserListItem) => void;
  isReset?: boolean;
  className?: string;
}

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px]' },
  { id: 'lastname', name: 'Фамилия', className: 'min-w-[120px]' },
  { id: 'firstname', name: 'Имя', className: 'min-w-[100px]' },
  { id: 'patronymic', name: 'Отчество', className: 'min-w-[100px]' },
  { id: 'phone', name: 'Телефон', className: 'min-w-[120px]' },
  { id: 'profession', name: 'Должность', className: 'min-w-[140px]' },
  { id: 'status', name: 'Статус', className: 'min-w-[140px]' },
] as const;

function formatCellValue(value: string | null | undefined): string {
  const normalized = value?.trim();
  if (!normalized || normalized === '-') {
    return '—';
  }

  return normalized;
}

function isEmptyCellValue(value: string | null | undefined): boolean {
  const normalized = value?.trim();
  return !normalized || normalized === '-';
}

export default function Users({ onUserClick, isReset, className }: UsersProps = {}) {
  const dispatch = useAppDispatch();
  const { items, pagination, search, organizationId, page, loading, error } = useAppSelector(
    (state) => state.users,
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
          <Table.Content aria-label="Пользователи" className="min-w-[900px]">
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => (
                <Table.Column
                  isRowHeader={column.id === 'lastname'}
                  className={column.className}
                >
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {items.map((user, index) => (
                <Table.Row
                  key={user.id}
                  id={String(user.id)}
                  className={`${onUserClick ? 'cursor-pointer' : ''}${index === items.length - 1 ? ' [&_td]:border-b-0' : ''}`}
                  onAction={onUserClick ? () => onUserClick(user) : undefined}
                >
                  <Table.Cell>
                    <span className="text-muted text-sm">{user.id}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={`text-sm font-medium ${isEmptyCellValue(user.lastname) ? 'text-muted/50' : 'text-foreground'}`}
                    >
                      {formatCellValue(user.lastname)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={`text-sm ${isEmptyCellValue(user.firstname) ? 'text-muted/50' : 'text-foreground'}`}
                    >
                      {formatCellValue(user.firstname)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={`text-sm ${isEmptyCellValue(user.patronymic) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(user.patronymic)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={`text-sm ${isEmptyCellValue(user.phone) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(user.phone)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span
                      className={`text-sm ${isEmptyCellValue(user.profession) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(user.profession)}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    {isEmptyCellValue(user.statusLabel) ? (
                      <span className="text-muted text-sm">—</span>
                    ) : (
                      <Chip size="sm" variant="secondary" className="max-w-[160px] whitespace-normal">
                        {user.statusLabel}
                      </Chip>
                    )}
                  </Table.Cell>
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
