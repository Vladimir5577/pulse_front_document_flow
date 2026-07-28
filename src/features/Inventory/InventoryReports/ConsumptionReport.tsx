'use client';

import { ChartColumn } from '@gravity-ui/icons';
import { Checkbox, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { TableCommon } from '@/components/TableCommon';
import { formatDateHumanized } from '@/lib/utils';
import { selectInventoryReports } from '@/redux/inventory/inventoryReportsSlice';
import { fetchConsumptionReport } from '@/redux/inventory/inventoryReportsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryReportPeriod } from '@/types/features/inventory';

/** Колонку «Устройство» добавляем только в разрезе по устройствам. */
const BASE_COLUMNS = [
  { id: 'nomenclature', name: 'Номенклатура', className: 'min-w-[220px] w-[50%]' },
  { id: 'quantity', name: 'Количество', className: 'w-[25%]' },
  { id: 'entries', name: 'Движений', className: 'w-[25%]' },
] as const;

const DEVICE_COLUMN = {
  id: 'device',
  name: 'Устройство',
  className: 'min-w-[160px] w-[25%]',
} as const;

/**
 * Количество приходит decimal СТРОКОЙ. Итог считаем в целых тысячных:
 * прямое сложение float копит погрешность, а отчёт — основание для акта списания
 * и обязан сходиться точно.
 */
function quantityToMilli(quantity: string): number {
  const value = Number(quantity);
  return Number.isFinite(value) ? Math.round(value * 1000) : 0;
}

/** Шапка периода — по period ИЗ ОТВЕТА (сервер мог подставить 30 дней или развернуть диапазон). */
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

/** Расход материалов за период, опционально в разрезе устройств. */
export function ConsumptionReport() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => selectInventoryReports(state).filters);
  const { rows, period, loading, error } = useAppSelector(
    (state) => selectInventoryReports(state).consumption,
  );

  // Разрез по устройствам — свойство одного просмотра, в общем слайсе не нужен.
  const [byDevice, setByDevice] = useState(false);

  // Панель монтируется при открытии вкладки; смена периода или разреза перезапрашивает отчёт.
  useEffect(() => {
    void dispatch(fetchConsumptionReport({ byDevice })).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch, filters.from, filters.to, byDevice]);

  if (loading && rows.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      </div>
    );
  }

  const columns = byDevice
    ? [BASE_COLUMNS[0], DEVICE_COLUMN, BASE_COLUMNS[1], BASE_COLUMNS[2]]
    : [...BASE_COLUMNS];

  const totalQuantityMilli = rows.reduce((sum, row) => sum + quantityToMilli(row.quantity), 0);
  const totalEntries = rows.reduce((sum, row) => sum + row.entries, 0);

  const renderBody = () => {
    if (!loading && error) {
      return <p className="text-danger text-sm">Не удалось загрузить отчёт: {error}</p>;
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <ChartColumn className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Расхода за период нет</EmptyState.Title>
            <EmptyState.Description>
              Попробуйте расширить период — расход появится после проведения документов расхода.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Расход материалов за период" contentClassName="min-w-[640px]">
        <Table.Header columns={columns}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'nomenclature'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row) => (
            <Table.Row
              key={`${row.nomenclature.id}-${row.device?.id ?? 'all'}`}
              id={`${row.nomenclature.id}-${row.device?.id ?? 'all'}`}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.nomenclature.name}</span>
              </Table.Cell>
              {byDevice ? (
                <Table.Cell className="align-top">
                  <span className="text-muted text-sm">{row.device?.name ?? '—'}</span>
                </Table.Cell>
              ) : null}
              <Table.Cell className="align-top">
                <span className="text-sm font-medium tabular-nums">{row.quantity}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm tabular-nums">{row.entries}</span>
              </Table.Cell>
            </Table.Row>
          ))}
          <Table.Row id="total" className="[&_td]:border-b-0">
            <Table.Cell className="align-top">
              <span className="text-sm font-semibold">Итого</span>
            </Table.Cell>
            {byDevice ? <Table.Cell className="align-top" /> : null}
            <Table.Cell className="align-top">
              <span className="text-sm font-semibold tabular-nums">
                {(totalQuantityMilli / 1000).toFixed(3)}
              </span>
            </Table.Cell>
            <Table.Cell className="align-top">
              <span className="text-sm font-semibold tabular-nums">{totalEntries}</span>
            </Table.Cell>
          </Table.Row>
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Checkbox
          isSelected={byDevice}
          onChange={(value) => setByDevice(Boolean(value))}
          className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Checkbox.Content className="flex items-center select-none">
            Разрез по устройствам
          </Checkbox.Content>
        </Checkbox>

        <PeriodHeader period={period} />
      </div>

      {renderBody()}

      <p className="text-muted text-xs">
        В системе выдача расходника — сразу расход, в 1С он числится до акта. Этот отчёт
        показывает, что за период ушло, и служит основанием для акта.
      </p>
    </div>
  );
}
