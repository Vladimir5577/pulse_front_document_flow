'use client';

import { ArrowLeft, ListCheck, Plus } from '@gravity-ui/icons';
import { Button, Chip, Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { formatDateHumanized } from '@/lib/utils';
import {
  clearInventoryReconciliationCurrent,
  selectInventoryReconciliation,
} from '@/redux/inventory/inventoryReconciliationSlice';
import {
  fetchInventoryReconciliation,
  fetchInventoryReconciliations,
} from '@/redux/inventory/inventoryReconciliationThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryReconciliationLineFilters,
  InventoryReconciliationStatusValue,
} from '@/types/features/inventory';

import { ReconciliationCreateForm } from './ReconciliationCreateForm';
import { ReconciliationLinesTable } from './ReconciliationLinesTable';
import { ReconciliationSummaryBar } from './ReconciliationSummaryBar';

const STATUS_CHIP_COLORS: Record<
  InventoryReconciliationStatusValue,
  'default' | 'warning' | 'success'
> = {
  draft: 'default',
  in_progress: 'warning',
  done: 'success',
};

const TABLE_COLUMNS = [
  { id: 'date', name: 'Дата сверки', className: 'min-w-[160px] w-[26%]' },
  { id: 'warehouse', name: 'Склад', className: 'w-[26%]' },
  { id: 'status', name: 'Статус', className: 'w-[16%]' },
  { id: 'lines', name: 'Строк', className: 'w-[10%]' },
  { id: 'author', name: 'Кто создал', className: 'w-[22%]' },
] as const;

export default function InventoryReconciliation() {
  const dispatch = useAppDispatch();
  const { items, pagination, page, loading, current } = useAppSelector(
    selectInventoryReconciliation,
  );

  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const isDetailOpen = current.reconciliation !== null || current.loading;

  useEffect(() => {
    void dispatch(fetchInventoryReconciliations());
  }, [dispatch]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchInventoryReconciliations({ page: nextPage }));
    },
    [dispatch],
  );

  const openReconciliation = useCallback(
    (id: number) => {
      void dispatch(fetchInventoryReconciliation(id));
    },
    [dispatch],
  );

  const backToList = useCallback(() => {
    dispatch(clearInventoryReconciliationCurrent());
    // Пока сверка была открыта, её статус и число строк могли измениться — перечитываем список.
    void dispatch(fetchInventoryReconciliations());
  }, [dispatch]);

  const handleCreated = useCallback(
    (id: number) => {
      openReconciliation(id);
    },
    [openReconciliation],
  );

  const handleSummaryFilterChange = useCallback(
    (next: Partial<InventoryReconciliationLineFilters>) => {
      const id = current.reconciliation?.id;
      if (id === undefined) return;
      void dispatch(fetchInventoryReconciliation(id, { filters: next, page: 1 }));
    },
    [current.reconciliation?.id, dispatch],
  );

  const renderListBody = () => {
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
              <ListCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Сверок пока нет</EmptyState.Title>
            <EmptyState.Description>
              Загрузите оборотно-сальдовую ведомость из 1С — система сравнит её с остатками
              и объяснит расходники автоматически.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Сверки остатков с 1С" contentClassName="min-w-[760px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'date'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {items.map((item, index) => (
            <Table.Row
              key={item.id}
              id={String(item.id)}
              className={[
                'cursor-pointer',
                index === items.length - 1 ? '[&_td]:border-b-0' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onAction={() => openReconciliation(item.id)}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">
                  {formatDateHumanized(item.as_of_date)}
                </span>
                {item.title ? (
                  <span className="text-muted block text-xs">{item.title}</span>
                ) : null}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{item.warehouse?.name ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <Chip color={STATUS_CHIP_COLORS[item.status.value]} size="sm" variant="soft">
                  {item.status.label}
                </Chip>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm tabular-nums">{item.lines_count}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{item.created_by?.fullName ?? '—'}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  const renderDetail = () => {
    if (current.loading && current.reconciliation === null) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!current.loading && current.error !== null && current.reconciliation === null) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ListCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Не удалось открыть сверку</EmptyState.Title>
            <EmptyState.Description>{current.error}</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    if (current.reconciliation === null) {
      return null;
    }

    return (
      <div className="flex w-full flex-col gap-5 px-4 py-4 sm:px-6">
        {current.summary ? (
          <ReconciliationSummaryBar
            filters={current.filters}
            reconciliation={current.reconciliation}
            summary={current.summary}
            onFilterChange={handleSummaryFilterChange}
          />
        ) : null}
        <ReconciliationLinesTable />
      </div>
    );
  };

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          <div className="flex w-full items-center justify-between gap-3">
            {isDetailOpen ? (
              <Button size="sm" variant="ghost" onPress={backToList}>
                <ArrowLeft className="size-4" />
                Назад к списку
              </Button>
            ) : (
              <h1 className="text-base font-semibold">Сверка остатков с 1С</h1>
            )}
            {!isDetailOpen ? (
              <Button
                className="shrink-0"
                size="sm"
                variant="primary"
                onPress={() => setIsCreateOpen(true)}
              >
                <Plus className="size-4" />
                Новая сверка
              </Button>
            ) : null}
          </div>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {isDetailOpen ? renderDetail() : renderListBody()}
        </Widget.Content>

        {!isDetailOpen && totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={currentPage}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              totalItems={totalItems}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>

      <ReconciliationCreateForm
        isOpen={isCreateOpen}
        onCreated={handleCreated}
        onOpenChange={setIsCreateOpen}
      />
    </div>
  );
}
