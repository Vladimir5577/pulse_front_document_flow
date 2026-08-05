'use client';

import { Box } from '@gravity-ui/icons';
import { Chip, Skeleton, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useEffect } from 'react';

import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchMyInventoryItems } from '@/redux/inventory/inventoryThunk';

import { InventoryOrgPathCell } from '../components/InventoryOrgPathCell';
import { InventoryStatusChip } from '../components/InventoryStatusChip';

/**
 * Имущество текущего сотрудника. Роль инвентаризации не нужна — свои вещи видит
 * любой, поэтому экран отдельный от админского списка и работает только на чтение.
 */
export default function InventoryMyItems() {
  const dispatch = useAppDispatch();
  const { myItems, myItemsLoading, myItemsError } = useAppSelector((state) => state.inventory);

  useEffect(() => {
    void dispatch(fetchMyInventoryItems());
  }, [dispatch]);

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="shrink-0">
          <Widget.Title>Моё имущество</Widget.Title>
          <p className="text-muted text-xs">
            Позиции, закреплённые за вами. Изменения вносит администратор инвентаризации.
          </p>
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
              <EmptyState.Title>За вами ничего не числится</EmptyState.Title>
              <EmptyState.Description>
                Здесь появится имущество, которое закрепят за вами.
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
      </Widget>
    </div>
  );
}
