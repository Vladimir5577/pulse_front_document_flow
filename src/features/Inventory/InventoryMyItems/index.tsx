'use client';

import { Box } from '@gravity-ui/icons';
import { Button, Chip, Skeleton, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryMyItemsSearchChanged } from '@/redux/inventory/inventorySlice';
import { fetchMyInventoryItems } from '@/redux/inventory/inventoryThunk';

import {
  DEFAULT_INVENTORY_PAGE_SIZE,
  INVENTORY_ADMIN_ROLES,
  INVENTORY_ROLES,
} from '../constants';
import { INVENTORY_NAV_LINK_CLASS } from '../components/InventoryBackLink';
import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventoryStatusChip } from '../components/InventoryStatusChip';

const SEARCH_DEBOUNCE_MS = 400;

/** Админские экраны — в сайдбаре их нет, вход только отсюда. */
const ADMIN_LINKS = [
  { href: '/inventory/all', label: 'Имущество предприятия', roles: INVENTORY_ROLES },
  { href: '/inventory/upd', label: 'Документы (УПД)', roles: INVENTORY_ROLES },
  { href: '/inventory/categories', label: 'Категории имущества', roles: INVENTORY_ADMIN_ROLES },
  { href: '/inventory/access', label: 'Доступы', roles: INVENTORY_ROLES },
] as const;

/**
 * Имущество текущего сотрудника. Роль инвентаризации не нужна — свои вещи видит
 * любой, поэтому экран отдельный от админского списка и работает только на чтение.
 */
export default function InventoryMyItems() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const {
    myItems,
    myItemsPage,
    myItemsTotal,
    myItemsSearch,
    myItemsLoading,
    myItemsError,
  } = useAppSelector((state) => state.inventory);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const adminLinks = ADMIN_LINKS.filter((link) =>
    link.roles.some((role) => userRoles.includes(role)),
  );

  const [searchDraft, setSearchDraft] = useState(myItemsSearch);
  const totalPages = Math.max(1, Math.ceil(myItemsTotal / DEFAULT_INVENTORY_PAGE_SIZE));

  useEffect(() => {
    void dispatch(fetchMyInventoryItems(1));
  }, [dispatch]);

  useEffect(() => {
    if (searchDraft === myItemsSearch) return;

    const timeoutId = window.setTimeout(() => {
      dispatch(inventoryMyItemsSearchChanged(searchDraft));
      void dispatch(fetchMyInventoryItems(1));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, myItemsSearch, searchDraft]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchMyInventoryItems(nextPage));
    },
    [dispatch],
  );

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      {adminLinks.length > 0 ? (
        <nav className="mb-3 flex flex-wrap gap-1" aria-label="Инвентаризация">
          {adminLinks.map((link) => (
            <Button
              key={link.href}
              size="sm"
              variant="ghost"
              className={INVENTORY_NAV_LINK_CLASS}
              onPress={() => router.push(link.href)}
            >
              {link.label}
            </Button>
          ))}
        </nav>
      ) : null}
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="shrink-0">
          <Widget.Title>Моё имущество</Widget.Title>
          <p className="text-muted text-xs">
            Позиции, закреплённые за вами. Изменения вносит администратор инвентаризации.
          </p>
        </div>

        <div className="w-full min-w-0 sm:w-72">
          <DocumentsFlowTextFilter
            aria-label="Поиск по моему имуществу"
            placeholder="Наименование, инв. или серийный номер"
            value={searchDraft}
            onChange={setSearchDraft}
          />
        </div>

        {myItemsError ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {myItemsError}
          </p>
        ) : null}

        {myItemsLoading && myItems.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-20 rounded" />
                <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
            ))}
          </div>
        ) : null}

        {!myItemsLoading && myItems.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Box className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {myItemsSearch.trim() ? 'Ничего не найдено' : 'За вами ничего не числится'}
              </EmptyState.Title>
              <EmptyState.Description>
                {myItemsSearch.trim()
                  ? 'Попробуйте изменить запрос.'
                  : 'Здесь появится имущество, которое закрепят за вами.'}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : null}

        {myItems.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Моё имущество" className="w-full min-w-[640px]">
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column className="w-[130px]">№</Table.Column>
                  <Table.Column isRowHeader>Наименование</Table.Column>
                  <Table.Column className="w-[170px]">Категория</Table.Column>
                  <Table.Column className="w-[180px]">Организация</Table.Column>
                  <Table.Column className="w-[140px]">Статус</Table.Column>
                </Table.Header>
                <Table.Body>
                  {myItems.map((item) => (
                    <Table.Row key={item.id} id={String(item.id)}>
                      <Table.Cell className="text-muted font-mono text-xs">
                        {item.inventoryNumber ?? 'б/н'}
                      </Table.Cell>
                      <Table.Cell className="font-medium">{item.name}</Table.Cell>
                      <Table.Cell className="text-muted text-sm">
                        {item.category?.name ?? (
                          <Chip size="sm" color="warning" variant="soft">
                            <Chip.Label>Без категории</Chip.Label>
                          </Chip>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <InventoryOrgPathCell
                          path={item.organization.path}
                          name={item.organization.name}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        <InventoryStatusChip status={item.status} statusLabel={item.statusLabel} />
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}

        {totalPages > 1 ? (
          <Pagination
            currentPage={myItemsPage}
            totalPages={totalPages}
            totalItems={myItemsTotal}
            itemsPerPage={DEFAULT_INVENTORY_PAGE_SIZE}
            isLoading={myItemsLoading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
