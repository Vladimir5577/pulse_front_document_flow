'use client';

import { ArrowDownToLine, CircleCheck } from '@gravity-ui/icons';
import { Button, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { WAREHOUSE_PAGE_SIZE, WAREHOUSE_RESOLUTION_LABELS } from '@/features/Warehouse/constants';
import { formatQtyActual } from '@/features/Warehouse/decimal';
import { LossResolutionSheet } from '@/features/Warehouse/LossResolutionSheet';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { downloadWarehouseLosses, fetchWarehouseLosses } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseLossRow, WarehouseResolution } from '@/types/features/warehouse';

const TABLE_COLUMNS = [
  { id: 'name', name: 'Позиция', className: 'min-w-[200px] w-[19%]' },
  { id: 'holder', name: 'Держатель', className: 'min-w-[170px] w-[15%]' },
  { id: 'responsible', name: 'Ответственный', className: 'min-w-[160px] w-[14%]' },
  { id: 'room', name: 'Кабинет', className: 'w-[8%]' },
  { id: 'invNumber', name: 'Инв. №', className: 'min-w-[130px] w-[11%]' },
  { id: 'qty', name: 'Ожидаем / факт', className: 'min-w-[130px] w-[11%]' },
  { id: 'kind', name: 'Расхождение', className: 'min-w-[130px] w-[10%]' },
  { id: 'resolution', name: 'Решение', className: 'min-w-[120px] w-[8%]' },
  { id: 'actions', name: '', className: 'min-w-[110px] w-[4%]' },
] as const;

/**
 * Кто вправе закрывать расхождение. Совпадает с CanWrite на бэкенде
 * (`internal/auth/roles.go`: администратор инвентаризации или МОЛ), поэтому
 * наблюдатель не увидит кнопку, которая всё равно вернула бы ему 403.
 * ROLE_ADMIN получает права инвентаризации через иерархию, но в токене лежит
 * сырым, без разворота — поэтому проверяется отдельно.
 */
const RESOLUTION_ROLES = ['ROLE_ADMIN', 'ROLE_INVENTORY_ADMIN', 'ROLE_INVENTORY_MOL'];

/** Держатель строки потерь: человек, отдел или склад — что из этого заполнено. */
function lossHolder(row: WarehouseLossRow): string {
  return row.holderPerson ?? row.holderDepartment ?? row.warehouse ?? '—';
}

/** Неизвестный код решения показываем как есть: сырой код полезнее, чем прочерк. */
function resolutionLabel(resolution: string | null): string {
  if (resolution === null) {
    return '—';
  }

  return WAREHOUSE_RESOLUTION_LABELS[resolution as WarehouseResolution] ?? resolution;
}

export function LossesTable() {
  const dispatch = useAppDispatch();
  const { rows, pagination, offset, loading } = useAppSelector((state) => state.warehouse.losses);
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const [downloading, setDownloading] = useState(false);

  // Локальное состояние, а не redux: панель открывается только отсюда и живёт
  // ровно столько, сколько оператор её держит. Заводить срез ради этого нечего.
  const [resolving, setResolving] = useState<WarehouseLossRow | null>(null);

  const canResolve = roles.some((role) => RESOLUTION_ROLES.includes(role));

  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? WAREHOUSE_PAGE_SIZE;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await dispatch(downloadWarehouseLosses());
    } catch {
      // Ошибка уже показана toast-ом в apiFetch.
    } finally {
      setDownloading(false);
    }
  };

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <CircleCheck className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Потерь нет</EmptyState.Title>
            <EmptyState.Description>
              Расхождения появятся здесь, когда факт разойдётся с ожиданием.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Журнал потерь" contentClassName="min-w-[1100px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'name'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={row.holdingId}
              id={String(row.holdingId)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{lossHolder(row)}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{row.responsiblePerson}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.room ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="font-mono text-sm">{row.invNumber ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">{row.qtyExpected}</span>
                {/* «не считали» и «0» — разные исходы, поэтому не сводим их к прочерку. */}
                <span className="text-muted block text-xs tabular-nums">
                  факт: {formatQtyActual(row.qtyActual)}
                  {row.qtyDiff !== null ? ` · разница: ${row.qtyDiff}` : ''}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{row.discrepancyKind}</span>
                {row.outcome !== null ? (
                  <span className="text-muted block text-xs">{row.outcome}</span>
                ) : null}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{resolutionLabel(row.resolution)}</span>
                {row.resolutionRef !== null ? (
                  <span className="text-muted block text-xs break-words">{row.resolutionRef}</span>
                ) : null}
                {row.note !== null ? (
                  <span className="text-muted block text-xs">{row.note}</span>
                ) : null}
              </Table.Cell>
              <Table.Cell className="align-top">
                {canResolve ? (
                  <Button
                    className="whitespace-nowrap"
                    size="sm"
                    variant="secondary"
                    onPress={() => setResolving(row)}
                  >
                    {row.resolution === null ? 'Списать' : 'Изменить'}
                  </Button>
                ) : null}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex justify-end">
        <Button isDisabled={downloading} variant="secondary" onPress={() => void handleDownload()}>
          {downloading ? <Spinner size="sm" color="accent" /> : <ArrowDownToLine className="size-4" />}
          Скачать журнал потерь
        </Button>
      </div>

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          isLoading={loading}
          itemsPerPage={limit}
          totalItems={total}
          totalPages={totalPages}
          onPageChange={(page) => {
            void dispatch(fetchWarehouseLosses({ offset: (page - 1) * limit })).catch(() => {
              // Ошибка уже показана toast-ом в apiFetch.
            });
          }}
        />
      ) : null}

      <LossResolutionSheet
        offset={offset}
        row={resolving}
        onClose={() => setResolving(null)}
      />
    </div>
  );
}
