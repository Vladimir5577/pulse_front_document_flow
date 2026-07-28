'use client';

import { Table } from '@heroui/react';

import { TableCommon } from '@/components/TableCommon';
import { inventoryDocumentNumberLabel } from '@/features/Inventory/inventoryApi';
import { formatDateHumanized } from '@/lib/utils';
import { selectInventoryDevices } from '@/redux/inventory/inventoryDevicesSlice';
import { useAppSelector } from '@/redux/hooks';
import type { InventoryDevice, InventoryMovement } from '@/types/features/inventory';

function holderLabel(movement: InventoryMovement): string {
  if (!movement.holder) {
    return '—';
  }
  return movement.holder.type === 'warehouse'
    ? `${movement.holder.name} (склад)`
    : movement.holder.name;
}

function documentLabel(movement: InventoryMovement): string {
  if (!movement.document) {
    return '—';
  }
  return `${movement.document.type.label} ${inventoryDocumentNumberLabel(movement.document.number)}`;
}

export type DeviceMovementsTabProps = {
  device: InventoryDevice;
  /** `movements` — журнал движений; `consumption` — расход материалов в устройство. */
  mode: 'movements' | 'consumption';
};

/**
 * Два представления в одном файле: строки у обоих одинаковой формы
 * (`InventoryMovement`), различается только источник и свёртка сверху.
 */
export function DeviceMovementsTab({ mode }: DeviceMovementsTabProps) {
  const movements = useAppSelector((state) =>
    mode === 'movements'
      ? selectInventoryDevices(state).current.movements
      : selectInventoryDevices(state).current.consumption,
  );
  const totals = useAppSelector((state) => selectInventoryDevices(state).current.consumptionTotals);

  if (mode === 'consumption' && movements.length === 0 && totals.length === 0) {
    return <p className="text-muted text-sm">Расхода материалов в это устройство не было.</p>;
  }
  if (mode === 'movements' && movements.length === 0) {
    return <p className="text-muted text-sm">Движений по устройству пока нет.</p>;
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {mode === 'consumption' && totals.length > 0 ? (
        // Свёртка крупно сверху: человек сначала отвечает «сколько всего ушло в машину»,
        // а уже потом смотрит построчно, какими документами.
        <section className="flex flex-col gap-2">
          <h3 className="text-foreground text-sm font-semibold">Всего израсходовано</h3>
          <ul className="flex flex-wrap gap-2">
            {totals.map((total) => (
              <li
                key={total.nomenclature.id}
                className="border-border flex items-baseline gap-2 rounded-xl border px-3 py-2"
              >
                <span className="text-foreground text-sm">{total.nomenclature.name}</span>
                <span className="text-foreground text-base font-semibold tabular-nums">
                  {total.quantity}
                </span>
                <span className="text-muted text-xs">{total.nomenclature.unit.label}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <TableCommon
        ariaLabel={mode === 'movements' ? 'Движения устройства' : 'Расход материалов в устройство'}
        contentClassName="min-w-[860px]"
      >
        <Table.Header>
          <Table.Column isRowHeader className="w-[12%]">
            Дата
          </Table.Column>
          <Table.Column className="w-[24%]">Документ</Table.Column>
          {mode === 'movements' ? <Table.Column className="w-[12%]">Направление</Table.Column> : null}
          <Table.Column className="w-[22%]">Номенклатура</Table.Column>
          <Table.Column className="w-[10%]">Кол-во</Table.Column>
          <Table.Column className="w-[20%]">Держатель</Table.Column>
          <Table.Column className="w-[12%]">Кабинет</Table.Column>
        </Table.Header>
        <Table.Body>
          {movements.map((movement, index) => (
            <Table.Row
              key={movement.id}
              id={String(movement.id)}
              className={index === movements.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-muted text-sm whitespace-nowrap">
                  {formatDateHumanized(movement.operation_date)}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{documentLabel(movement)}</span>
              </Table.Cell>
              {mode === 'movements' ? (
                <Table.Cell className="align-top">
                  {movement.direction > 0 ? (
                    <span className="text-success text-sm font-medium">+ приход</span>
                  ) : (
                    <span className="text-danger text-sm font-medium">− расход</span>
                  )}
                </Table.Cell>
              ) : null}
              <Table.Cell className="align-top">
                <span className="text-sm">{movement.nomenclature.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm tabular-nums">
                  {movement.quantity} {movement.nomenclature.unit.label}
                </span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{holderLabel(movement)}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{movement.room?.name ?? '—'}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    </div>
  );
}
