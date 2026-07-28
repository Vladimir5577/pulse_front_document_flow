'use client';

import { ArrowRightArrowLeft } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Label, ListBox, Select, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { DEFAULT_PAGE } from '@/config';
import {
  inventoryDocumentNumberLabel,
  inventoryUrl,
} from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { formatDateHumanized } from '@/lib/utils';
import {
  selectInventoryReports,
  setInventoryMovementsQuery,
} from '@/redux/inventory/inventoryReportsSlice';
import { fetchMovementsReport } from '@/redux/inventory/inventoryReportsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryReportPeriod, InventoryWarehouse } from '@/types/features/inventory';

const TABLE_COLUMNS = [
  { id: 'date', name: 'Дата', className: 'w-[12%]' },
  { id: 'document', name: 'Документ', className: 'w-[16%]' },
  { id: 'nomenclature', name: 'Номенклатура', className: 'min-w-[180px] w-[24%]' },
  { id: 'direction', name: 'Направление', className: 'w-[12%]' },
  { id: 'quantity', name: 'Количество', className: 'w-[10%]' },
  { id: 'holder', name: 'Держатель', className: 'w-[16%]' },
  { id: 'room', name: 'Кабинет', className: 'w-[10%]' },
] as const;

/** Склады для фильтра — одноразовая подгрузка, в редаксе им делать нечего. */
function useWarehouseOptions() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [warehouses, setWarehouses] = useState<InventoryWarehouse[]>([]);

  useEffect(() => {
    let cancelled = false;

    apiFetch<Record<string, unknown>>(
      inventoryUrl('/warehouses', new URLSearchParams({ page: '1', page_size: '100' })),
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    )
      .then((response) => {
        // Ключ массива в ответе — 'warehouses' (конверт {warehouses: [...], pagination}).
        const items = response['warehouses'];
        if (!cancelled) {
          setWarehouses(Array.isArray(items) ? (items as InventoryWarehouse[]) : []);
        }
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; фильтр просто останется пустым.
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return warehouses;
}

/**
 * Шапку периода рисуем по period ИЗ ОТВЕТА, а не по полям формы: без дат сервер
 * берёт последние 30 дней, а перевёрнутый диапазон разворачивает — иначе шапка
 * разойдётся с данными и человек прочитает не тот отчёт.
 */
function PeriodHeader({ period }: { period: InventoryReportPeriod | null }) {
  if (!period) {
    return null;
  }

  return (
    <p className="text-muted text-sm">
      Период: с {formatDateHumanized(period.from)} по {formatDateHumanized(period.to)}
    </p>
  );
}

/** Журнал движений ТМЦ за период с фильтром по складу. */
export function MovementsReport() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => selectInventoryReports(state).filters);
  const { rows, period, pagination, loading, error, warehouseId, page } = useAppSelector(
    (state) => selectInventoryReports(state).movements,
  );
  const warehouses = useWarehouseOptions();

  // Панель вкладки монтируется при открытии; смена общего периода перезапрашивает
  // отчёт с первой страницы — старый offset к новым датам не имеет смысла.
  useEffect(() => {
    dispatch(setInventoryMovementsQuery({ page: DEFAULT_PAGE }));
    void dispatch(fetchMovementsReport({ page: DEFAULT_PAGE })).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch, filters.from, filters.to]);

  const handleWarehouseChange = useCallback(
    (next: Key | null) => {
      const value = next ? String(next) : '';
      dispatch(setInventoryMovementsQuery({ warehouseId: value, page: DEFAULT_PAGE }));
      void dispatch(fetchMovementsReport({ warehouseId: value, page: DEFAULT_PAGE })).catch(
        () => {
          // Ошибка уже показана toast-ом в apiFetch.
        },
      );
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryMovementsQuery({ page: nextPage }));
      void dispatch(fetchMovementsReport({ page: nextPage })).catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      });
    },
    [dispatch],
  );

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && error) {
      return <p className="text-danger text-sm">Не удалось загрузить отчёт: {error}</p>;
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ArrowRightArrowLeft className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Движений за период нет</EmptyState.Title>
            <EmptyState.Description>
              Попробуйте расширить период или сбросить фильтр по складу.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Движения ТМЦ за период" contentClassName="min-w-[900px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'nomenclature'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={row.id}
              id={String(row.id)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-muted text-sm whitespace-nowrap">
                  {formatDateHumanized(row.operation_date)}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {row.document ? (
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {inventoryDocumentNumberLabel(row.document.number)}
                    </span>
                    <span className="text-muted text-xs">{row.document.type.label}</span>
                  </div>
                ) : (
                  <span className="text-muted text-sm">—</span>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{row.nomenclature.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {row.direction === 1 ? (
                  <span className="text-success text-sm font-medium">+ приход</span>
                ) : (
                  <span className="text-danger text-sm font-medium">− расход</span>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm font-medium tabular-nums">{row.quantity}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {row.holder ? (
                  <>
                    <span className="text-sm">{row.holder.name}</span>
                    {row.holder.type === 'warehouse' ? (
                      <span className="text-muted text-xs"> (склад)</span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-muted text-sm">—</span>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.room?.name ?? '—'}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Select
          className="w-full sm:max-w-xs"
          placeholder="Все склады"
          value={warehouseId || null}
          onChange={handleWarehouseChange}
          aria-label="Склад"
        >
          <Label>Склад</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— Все —">
                — Все —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {warehouses.map((warehouse) => (
                <ListBox.Item
                  key={warehouse.id}
                  id={String(warehouse.id)}
                  textValue={warehouse.name}
                >
                  {warehouse.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <PeriodHeader period={period} />
      </div>

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          isLoading={loading}
          onPageChange={handlePageChange}
        />
      ) : null}
    </div>
  );
}
