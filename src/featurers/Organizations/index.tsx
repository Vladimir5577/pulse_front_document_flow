'use client';

import { Briefcase, Plus } from '@gravity-ui/icons';
import { Button, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { OrganizationsSearch } from '@/featurers/Organizations/OrganizationsSearch';
import { fetchOrganizationsList } from '@/redux/organizations/organizationsThunk';
import { setOrganizationsQuery } from '@/redux/organizations/organizationsSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { OrganizationListItem } from '@/types/features/organizations';

const TABLE_COLUMNS = [
  { id: 'name', name: 'Название', className: 'min-w-[220px] w-[38%]' },
  { id: 'legalAddress', name: 'Адрес', className: 'min-w-[160px] w-[28%]' },
  { id: 'phone', name: 'Телефон', className: 'w-[17%]' },
  { id: 'email', name: 'Email', className: 'w-[17%]' },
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

export default function Organizations() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { items, pagination, search, page, loading } = useAppSelector(
    (state) => state.organizations,
  );

  const isAdmin = Boolean(user?.roles?.includes('ROLE_ADMIN'));

  useEffect(() => {
    void dispatch(fetchOrganizationsList());
  }, [dispatch]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasSearch = search.trim().length > 0;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setOrganizationsQuery({ page: nextPage }));
      void dispatch(fetchOrganizationsList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleRowAction = useCallback(
    (organization: OrganizationListItem) => {
      router.push(`/organizations/${organization.id}`);
    },
    [router],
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
              <Briefcase className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasSearch ? 'Ничего не найдено' : 'Организаций пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasSearch
                ? 'Попробуйте изменить запрос или сбросить фильтр.'
                : 'Список организаций появится здесь после добавления записей.'}
            </EmptyState.Description>
          </EmptyState.Header>
          {isAdmin && !hasSearch ? (
            <EmptyState.Content>
              <Button variant="primary" isDisabled>
                Создать организацию
              </Button>
            </EmptyState.Content>
          ) : null}
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Организации" className="min-w-[720px]">
            <Table.Header columns={[...TABLE_COLUMNS]}>
              {(column) => (
                <Table.Column
                  isRowHeader={column.id === 'name'}
                  className={column.className}
                >
                  {column.name}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {items.map((organization, index) => (
                <Table.Row
                  key={organization.id}
                  id={String(organization.id)}
                  className={`cursor-pointer ${index === items.length - 1 ? '[&_td]:border-b-0' : ''}`}
                  onAction={() => handleRowAction(organization)}
                >
                  <Table.Cell className="align-top">
                    <span
                      className="text-foreground line-clamp-2 text-sm font-medium"
                      title={organization.name}
                    >
                      {organization.name}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="align-top">
                    <span
                      className={`text-sm ${isEmptyCellValue(organization.legalAddress) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(organization.legalAddress)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="align-top">
                    <span
                      className={`text-sm ${isEmptyCellValue(organization.phone) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(organization.phone)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="align-top">
                    <span
                      className={`text-sm ${isEmptyCellValue(organization.email) ? 'text-muted/50' : 'text-muted'}`}
                    >
                      {formatCellValue(organization.email)}
                    </span>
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
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Widget.Description className="shrink-0">
            Всего организаций: {totalItems}
          </Widget.Description>

          <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-end lg:w-auto lg:shrink-0">
            <OrganizationsSearch className="w-full sm:min-w-[280px] sm:max-w-md" />
            {isAdmin ? (
              <Button
                variant="primary"
                isDisabled
                className="shrink-0"
              >
                <Plus className="size-4" />
                Создать
              </Button>
            ) : null}
          </div>
        </Widget.Header>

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
