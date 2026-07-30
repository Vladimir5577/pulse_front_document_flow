'use client';

import { Car, FunnelXmark } from '@gravity-ui/icons';
import { Button, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback } from 'react';

import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { tkoVehicleFiltersReset } from '@/redux/tkoVehicles/tkoVehiclesSlice';
import { fetchTkoVehicleList } from '@/redux/tkoVehicles/tkoVehiclesThunk';
import type {
  TkoVehicleFilters,
  TkoVehicleListItem,
} from '@/types/features/tkoVehicles';

import { VehicleStatusChip } from '../components/VehicleStatusChip';
import { useTkoVehiclesPageUrl } from '../hooks/useTkoVehiclesPageUrl';
import {
  formatDecimal,
  formatDriverName,
} from '../utils';

const EMPTY_FILTERS: TkoVehicleFilters = {
  organizationId: '',
  status: '',
};

type ColumnId =
  | 'license_number'
  | 'model'
  | 'type'
  | 'organization'
  | 'volume'
  | 'driver'
  | 'fuel_consumption_norm'
  | 'planned_write_off';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'license_number', name: 'Госномер', className: 'w-[150px]' },
  { id: 'model', name: 'Модель', className: 'w-[140px]' },
  { id: 'type', name: 'Тип', className: 'w-[120px]' },
  { id: 'organization', name: 'Филиал', className: 'w-[140px]' },
  { id: 'volume', name: 'Объём, м³', className: 'w-[90px]' },
  { id: 'driver', name: 'Водитель', className: 'w-[160px]' },
  { id: 'fuel_consumption_norm', name: 'Норма расхода', className: 'w-[110px]' },
  { id: 'planned_write_off', name: 'Дата списания', className: 'w-[120px]' },
];

type VehiclesListTableProps = {
  selectedVehicleId: number | 'new' | null;
  onSelectVehicle: (vehicleId: number) => void;
};

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-4 w-40 max-w-full flex-1 rounded" />
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function renderCell(columnId: ColumnId, item: TkoVehicleListItem) {
  switch (columnId) {
    case 'license_number':
      return (
        <div className="flex min-w-0 flex-col items-start gap-1">
          <span className="font-mono text-xs font-semibold whitespace-nowrap">
            {item.license_number}
          </span>
          <div className="w-fit">
            <VehicleStatusChip
              status={item.status}
              statusLabel={item.status_label}
            />
          </div>
        </div>
      );
    case 'model':
      return (
        <span className="whitespace-normal break-words font-medium">
          {item.model}
        </span>
      );
    case 'type':
      return (
        <span className="text-muted text-sm whitespace-normal break-words">
          {item.type}
        </span>
      );
    case 'organization':
      return (
        <span className="text-muted text-sm whitespace-normal break-words">
          {item.organization?.name ?? '—'}
        </span>
      );
    case 'volume':
      return (
        <span className="text-muted text-sm whitespace-nowrap tabular-nums">
          {formatDecimal(item.volume)}
        </span>
      );
    case 'driver':
      return (
        <span className="text-sm whitespace-normal break-words">
          {formatDriverName(item.driver)}
        </span>
      );
    case 'fuel_consumption_norm':
      return (
        <span className="text-muted text-sm whitespace-nowrap tabular-nums">
          {formatDecimal(item.fuel_consumption_norm)}
        </span>
      );
    case 'planned_write_off':
      return (
        <span className="text-muted whitespace-nowrap text-xs">
          {item.planned_write_off ? formatDate(item.planned_write_off) : '—'}
        </span>
      );
  }
}

export function VehiclesListTable({
  selectedVehicleId,
  onSelectVehicle,
}: VehiclesListTableProps) {
  const dispatch = useAppDispatch();
  const { items, filters, loading } = useAppSelector((state) => state.tkoVehicles);
  const { pageFromUrl, setPageInUrl } = useTkoVehiclesPageUrl();

  const hasAppliedFilters = Object.values(filters).some((value) => value !== '');

  const handleResetAll = useCallback(() => {
    dispatch(tkoVehicleFiltersReset());
    if (pageFromUrl <= 1) {
      void dispatch(fetchTkoVehicleList({ page: 1, filters: EMPTY_FILTERS }));
      return;
    }
    setPageInUrl(1);
  }, [dispatch, pageFromUrl, setPageInUrl]);

  if (loading && items.length === 0) {
    return <ListSkeleton />;
  }

  if (!loading && items.length === 0) {
    if (hasAppliedFilters) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FunnelXmark className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Ничего не найдено</EmptyState.Title>
            <EmptyState.Description>
              По текущим фильтрам ТС отсутствуют. Попробуйте изменить условия
              поиска.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button variant="secondary" size="sm" onPress={handleResetAll}>
              Сбросить фильтры
            </Button>
          </EmptyState.Content>
        </EmptyState>
      );
    }

    return (
      <EmptyState>
        <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Car className="size-6" />
            </EmptyState.Media>
          <EmptyState.Title>ТС пока нет</EmptyState.Title>
          <EmptyState.Description>
            Добавьте первое транспортное средство в справочник.
          </EmptyState.Description>
        </EmptyState.Header>
      </EmptyState>
    );
  }

  return (
    <Table
      variant="primary"
      className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
    >
      <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
        <Table.Content
          aria-label="Список транспортных средств ТКО"
          className="w-full min-w-[960px] table-fixed"
        >
          <Table.Header
            className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
            columns={TABLE_COLUMNS}
          >
            {(column) => (
              <Table.Column
                id={column.id}
                className={column.className}
                isRowHeader={column.id === 'license_number'}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = item.id === selectedVehicleId;
              return (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className={[
                    'cursor-pointer',
                    isSelected
                      ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7'
                      : '',
                    index === items.length - 1 ? '[&_td]:border-b-0' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onAction={() => onSelectVehicle(item.id)}
                >
                  {TABLE_COLUMNS.map((column) => (
                    <Table.Cell key={column.id} className={column.className}>
                      {renderCell(column.id, item)}
                    </Table.Cell>
                  ))}
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
