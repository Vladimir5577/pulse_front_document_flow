'use client';

import { Display, FunnelXmark, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, SearchField, Select, Spinner } from '@heroui/react';
import { DataGrid, EmptyState, Widget, type DataGridColumn } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { DEFAULT_PAGE } from '@/config';
import {
  selectInventoryDevices,
  setInventoryDevicesQuery,
} from '@/redux/inventory/inventoryDevicesSlice';
import { fetchInventoryDevices } from '@/redux/inventory/inventoryDevicesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryCredentialKindValue,
  InventoryDevice,
  InventoryDeviceFilters,
  InventoryDeviceStatusValue,
  InventoryNomenclature,
} from '@/types/features/inventory';

import { NomenclaturePicker } from '../InventoryDocuments/NomenclaturePicker';
import { DeviceDetailSheet } from './DeviceDetailSheet';
import { DeviceFormSheet } from './DeviceFormSheet';

const SEARCH_DEBOUNCE_MS = 400;

/** Локальные названия статусов для фильтра (в строках сервер отдаёт label). */
export const DEVICE_STATUS_CHOICES: readonly {
  value: InventoryDeviceStatusValue;
  label: string;
}[] = [
  { value: 'in_service', label: 'В работе' },
  { value: 'in_storage', label: 'На складе' },
  { value: 'in_repair', label: 'В ремонте' },
  { value: 'written_off', label: 'Списано' },
];

/** Цвет чипа статуса устройства. */
export const DEVICE_STATUS_CHIP_COLORS: Record<
  InventoryDeviceStatusValue,
  'default' | 'success' | 'warning' | 'danger'
> = {
  in_service: 'success',
  in_storage: 'default',
  in_repair: 'warning',
  written_off: 'danger',
};

/** Виды доступов для формы (в списке сервер отдаёт label). */
export const CREDENTIAL_KIND_CHOICES: readonly {
  value: InventoryCredentialKindValue;
  label: string;
}[] = [
  { value: 'admin', label: 'Администратор' },
  { value: 'web', label: 'Веб-интерфейс' },
  { value: 'ssh', label: 'SSH' },
  { value: 'snmp', label: 'SNMP' },
  { value: 'other', label: 'Другое' },
];

/** Короткое размещение для строки реестра; подробности — в паспорте карточки. */
function deviceLocationLabel(device: InventoryDevice): string {
  const location = device.location;
  if (!location || location.source === 'unknown') {
    return '—';
  }
  if (location.source === 'manual') {
    return device.manual_location ? `${device.manual_location} (вручную)` : '—';
  }
  const parts: string[] = [];
  if (location.holder) {
    parts.push(location.holder.name);
  }
  if (location.room) {
    parts.push(`каб. ${location.room.name}`);
  }

  return parts.length > 0 ? parts.join(', ') : '—';
}

const GRID_COLUMNS: DataGridColumn<InventoryDevice>[] = [
  {
    id: 'name',
    header: 'Название',
    isRowHeader: true,
    minWidth: 180,
    cell: (row) => <span className="text-sm font-medium">{row.name}</span>,
  },
  {
    id: 'nomenclature',
    header: 'Номенклатура',
    minWidth: 160,
    cell: (row) => <span className="text-muted text-sm">{row.nomenclature?.name ?? '—'}</span>,
  },
  {
    id: 'inventoryNumber',
    header: 'Инв. №',
    minWidth: 110,
    cell: (row) => <span className="text-muted text-sm">{row.inventory_number ?? '—'}</span>,
  },
  {
    id: 'serialNumber',
    header: 'Серийный №',
    minWidth: 120,
    cell: (row) => <span className="text-muted text-sm">{row.serial_number ?? '—'}</span>,
  },
  {
    id: 'status',
    header: 'Статус',
    minWidth: 120,
    cell: (row) => (
      <Chip color={DEVICE_STATUS_CHIP_COLORS[row.status.value]} size="sm" variant="soft">
        {row.status.label}
      </Chip>
    ),
  },
  {
    id: 'location',
    header: 'Размещение',
    minWidth: 180,
    cell: (row) => <span className="text-muted text-sm">{deviceLocationLabel(row)}</span>,
  },
  {
    id: 'ip',
    header: 'IP',
    minWidth: 120,
    cell: (row) =>
      // Сетевые поля режутся по ролям: без доступа честно пишем «скрыто»,
      // а не «—» — прочерк выглядит как незаполненное поле.
      row.network_visible ? (
        <span className="text-muted text-sm">{row.ip_address ?? '—'}</span>
      ) : (
        <span className="text-muted text-sm" title="Сетевые данные доступны администратору и МОЛу своего контура">
          скрыто
        </span>
      ),
  },
];

export default function InventoryDevices() {
  const dispatch = useAppDispatch();
  const { items, pagination, filters, page, loading } = useAppSelector(selectInventoryDevices);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  // Фильтр по номенклатуре: в редаксе живёт только id, объект — для показа в пикере.
  const [nomenclatureFilter, setNomenclatureFilter] = useState<InventoryNomenclature | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchInventoryDevices());
  }, [dispatch]);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === filters.search) {
        return;
      }
      const nextFilters = { search: searchDraft };
      dispatch(setInventoryDevicesQuery({ filters: nextFilters, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryDevices({ filters: nextFilters, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  const applyFilters = useCallback(
    (nextFilters: Partial<InventoryDeviceFilters>) => {
      dispatch(setInventoryDevicesQuery({ filters: nextFilters, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryDevices({ filters: nextFilters, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryDevicesQuery({ page: nextPage }));
      void dispatch(fetchInventoryDevices({ page: nextPage }));
    },
    [dispatch],
  );

  const handleNomenclatureFilterSelect = useCallback(
    (nomenclature: InventoryNomenclature | null) => {
      setNomenclatureFilter(nomenclature);
      applyFilters({ nomenclatureId: nomenclature ? String(nomenclature.id) : '' });
    },
    [applyFilters],
  );

  const handleResetFilters = useCallback(() => {
    setSearchDraft('');
    setNomenclatureFilter(null);
    applyFilters({ search: '', status: '', nomenclatureId: '' });
  }, [applyFilters]);

  const openDetail = useCallback((id: number) => {
    setDetailId(id);
    setIsDetailOpen(true);
  }, []);

  const handleSaved = useCallback(
    (deviceId: number) => {
      void dispatch(fetchInventoryDevices());
      openDetail(deviceId);
    },
    [dispatch, openDetail],
  );

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasFilters =
    filters.search.trim() !== '' || filters.status !== '' || filters.nomenclatureId !== '';

  const renderGridBody = () => {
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
              <Display className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'Ничего не найдено' : 'Устройств пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Попробуйте изменить запрос или сбросить фильтры.'
                : 'Добавьте первую карточку устройства: компьютер, принтер, сетевое оборудование.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <DataGrid
        aria-label="Реестр устройств"
        className="w-full min-w-0"
        columns={GRID_COLUMNS}
        contentClassName="w-full min-w-0"
        data={items}
        getRowId={(row) => row.id}
        scrollContainerClassName="w-full min-w-0"
        selectionBehavior="replace"
        selectionMode="single"
        onRowAction={(key) => {
          const id = Number(key);
          if (Number.isFinite(id)) {
            openDetail(id);
          }
        }}
        onSelectionChange={(keys) => {
          if (keys === 'all') return;
          const key = [...keys][0];
          if (key != null) {
            const id = Number(key);
            if (Number.isFinite(id)) {
              openDetail(id);
            }
          }
        }}
      />
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchField
              aria-label="Поиск по устройствам"
              variant="primary"
              className="w-full lg:max-w-md"
              value={searchDraft}
              onChange={setSearchDraft}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input
                  className="w-full"
                  placeholder="Поиск по названию, IP или серийнику…"
                />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <Button
              variant="primary"
              size="sm"
              className="shrink-0"
              onPress={() => setIsFormOpen(true)}
            >
              <Plus className="size-4" />
              Добавить устройство
            </Button>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
            <Select
              aria-label="Статус устройства"
              className="w-full"
              placeholder="Все статусы"
              value={filters.status || null}
              onChange={(key: Key | null) =>
                applyFilters({
                  status: (key ? String(key) : '') as InventoryDeviceFilters['status'],
                })
              }
            >
              <Label>Статус</Label>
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
                  {DEVICE_STATUS_CHOICES.map((status) => (
                    <ListBox.Item key={status.value} id={status.value} textValue={status.label}>
                      {status.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <div className="flex flex-col gap-1">
              <span className="text-muted text-xs">Номенклатура</span>
              <NomenclaturePicker
                selected={nomenclatureFilter}
                onSelect={handleNomenclatureFilterSelect}
              />
            </div>

            <Button
              aria-label="Сбросить фильтры"
              isDisabled={!hasFilters}
              size="sm"
              variant="ghost"
              className="self-end"
              onPress={handleResetFilters}
            >
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          </div>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderGridBody()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>

      <DeviceFormSheet
        device={null}
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onSaved={handleSaved}
      />

      <DeviceDetailSheet
        deviceId={detailId}
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
      />
    </div>
  );
}
