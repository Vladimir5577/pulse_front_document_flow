'use client';

import { Suitcase } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useEffect } from 'react';

import { TableCommon } from '@/components/TableCommon';
import { fetchInventoryMyStock } from '@/redux/inventory/inventoryStockThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

const TABLE_COLUMNS = [
  { id: 'nomenclature', name: 'Номенклатура', className: 'min-w-[240px] w-[60%]' },
  { id: 'quantity', name: 'Кол-во', className: 'w-[25%]' },
  { id: 'unit', name: 'Ед.', className: 'w-[15%]' },
] as const;

export default function MyProperty() {
  const dispatch = useAppDispatch();
  const { rows, loading } = useAppSelector((state) => state.inventoryStock.my);

  useEffect(() => {
    void dispatch(fetchInventoryMyStock());
  }, [dispatch]);

  const renderTableBody = () => {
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
              <Suitcase className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>За вами не числится имущества</EmptyState.Title>
            <EmptyState.Description>
              Когда материально ответственное лицо выдаст вам ТМЦ, они появятся в этом списке.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Моё имущество" contentClassName="min-w-[560px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column
              isRowHeader={column.id === 'nomenclature'}
              className={column.className}
            >
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={`${row.nomenclature.id}-${index}`}
              id={String(index)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.nomenclature.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm font-medium">{row.quantity}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm">{row.nomenclature.unit.label}</span>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-1 py-3">
          <Widget.Description className="shrink-0">
            Имущество, закреплённое за вами
          </Widget.Description>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderTableBody()}
        </Widget.Content>
      </Widget>
    </div>
  );
}
