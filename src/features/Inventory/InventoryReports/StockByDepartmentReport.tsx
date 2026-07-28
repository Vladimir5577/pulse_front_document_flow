'use client';

import { Boxes3 } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useEffect } from 'react';

import { TableCommon } from '@/components/TableCommon';
import { selectInventoryReports } from '@/redux/inventory/inventoryReportsSlice';
import { fetchStockByDepartmentReport } from '@/redux/inventory/inventoryReportsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const TABLE_COLUMNS = [
  { id: 'department', name: 'Подразделение', className: 'min-w-[220px] w-[60%]' },
  { id: 'positions', name: 'Позиций', className: 'w-[20%]' },
  { id: 'quantity', name: 'Количество', className: 'w-[20%]' },
] as const;

/**
 * Количество приходит decimal СТРОКОЙ. Сумму считаем в целых тысячных:
 * прямое сложение float копит погрешность (0.1 + 0.2 !== 0.3), а отчёт
 * обязан сходиться с учётом копейка в копейку.
 */
function quantityToMilli(quantity: string): number {
  const value = Number(quantity);
  return Number.isFinite(value) ? Math.round(value * 1000) : 0;
}

/** Срез остатков по подразделениям на текущий момент (без периода). */
export function StockByDepartmentReport() {
  const dispatch = useAppDispatch();
  const { rows, loading, error } = useAppSelector(
    (state) => selectInventoryReports(state).stockByDepartment,
  );

  // Панель вкладки монтируется только при открытии — это и есть ленивая загрузка.
  useEffect(() => {
    void dispatch(fetchStockByDepartmentReport()).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch]);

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
            <Boxes3 className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Остатков пока нет</EmptyState.Title>
          <EmptyState.Description>
            Остатки появятся после ввода начальных остатков или приходных документов.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  const totalPositions = rows.reduce((sum, row) => sum + row.positions, 0);
  const totalQuantityMilli = rows.reduce((sum, row) => sum + quantityToMilli(row.quantity), 0);

  return (
    <TableCommon ariaLabel="Остатки по подразделениям" contentClassName="min-w-[560px]">
      <Table.Header columns={[...TABLE_COLUMNS]}>
        {(column) => (
          <Table.Column isRowHeader={column.id === 'department'} className={column.className}>
            {column.name}
          </Table.Column>
        )}
      </Table.Header>
      <Table.Body>
        {rows.map((row) => (
          <Table.Row
            key={row.department?.id ?? 'none'}
            id={row.department?.id != null ? String(row.department.id) : 'none'}
          >
            <Table.Cell className="align-top">
              {row.department === null ? (
                // null — держатель без подразделения, подписываем прямо, а не «—».
                <span className="text-muted text-sm">Без подразделения</span>
              ) : (
                <span className="text-sm font-medium">{row.department.name}</span>
              )}
            </Table.Cell>
            <Table.Cell className="align-top">
              <span className="text-sm tabular-nums">{row.positions}</span>
            </Table.Cell>
            <Table.Cell className="align-top">
              <span className="text-sm font-medium tabular-nums">{row.quantity}</span>
            </Table.Cell>
          </Table.Row>
        ))}
        <Table.Row id="total" className="[&_td]:border-b-0">
          <Table.Cell className="align-top">
            <span className="text-sm font-semibold">Итого</span>
          </Table.Cell>
          <Table.Cell className="align-top">
            <span className="text-sm font-semibold tabular-nums">{totalPositions}</span>
          </Table.Cell>
          <Table.Cell className="align-top">
            <span className="text-sm font-semibold tabular-nums">
              {(totalQuantityMilli / 1000).toFixed(3)}
            </span>
          </Table.Cell>
        </Table.Row>
      </Table.Body>
    </TableCommon>
  );
}
