'use client';

import {
  ArrowRotateRight,
  Car,
  FileArrowUp,
  FunnelXmark,
  Pencil,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, SearchField, Select, Skeleton, Table } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deletePolygonVehicle,
  fetchPolygonOrganizations,
  fetchPolygonVehicles,
} from '@/redux/polygons/polygonsThunk';
import type { PolygonVehicleFilters, PolygonVehicleItem } from '@/types/features/polygons';

import {
  ALL_FILTER_KEY,
  DEFAULT_PAGE_SIZE,
  VEHICLE_STATUS_TABS,
} from './constants';
import { formatDriverName, getVehicleStatusColor } from './utils';
import { VehicleFormDialog } from './VehicleFormDialog';
import { VehiclesImportDialog } from './VehiclesImportDialog';

const EMPTY_FILTERS: PolygonVehicleFilters = {
  polygonId: '',
  organizationId: '',
  status: '',
  search: '',
};

const COLUMNS = [
  { id: 'plate', name: 'Госномер', className: 'w-[160px]' },
  { id: 'polygons', name: 'Полигоны', className: 'min-w-[220px]' },
  { id: 'model', name: 'Модель / Тип', className: 'min-w-[180px]' },
  { id: 'volume', name: 'Объём', className: 'w-[110px]' },
  { id: 'netWeight', name: 'Масса нетто', className: 'w-[130px]' },
  { id: 'orgDriver', name: 'Организация / Водитель', className: 'min-w-[180px]' },
  { id: 'status', name: 'Статус', className: 'w-[130px]' },
  { id: 'actions', name: '', className: 'w-[96px]' },
] as const;

function TableSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3" aria-hidden>
      {Array.from({ length: 8 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 py-2">
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-5 w-44 rounded-full" />
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function VehiclesTab() {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const {
    polygons,
    organizations,
    vehicles,
    vehiclesPagination,
    vehiclesLoading,
    vehiclesError,
  } = useAppSelector((state) => state.polygons);

  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<PolygonVehicleFilters>(EMPTY_FILTERS);
  const [searchDraft, setSearchDraft] = useState('');
  const [editingVehicle, setEditingVehicle] = useState<PolygonVehicleItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (searchDraft === filters.search) return;
    const timer = window.setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: searchDraft }));
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search, searchDraft]);

  const load = useCallback(() => {
    void dispatch(
      fetchPolygonVehicles({
        page,
        pageSize: DEFAULT_PAGE_SIZE,
        filters,
      }),
    ).then((res) => {
      if (res && page > 1 && res.items.length === 0 && res.pagination.total_pages < page) {
        setPage(Math.max(1, res.pagination.total_pages));
      }
    });
  }, [dispatch, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const hasFilters = Boolean(
    filters.polygonId || filters.organizationId || filters.status || filters.search.trim(),
  );

  const handleResetFilters = useCallback(() => {
    setSearchDraft('');
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingVehicle(null);
    setFormOpen(true);
  }, []);

  const handleEdit = useCallback((vehicle: PolygonVehicleItem) => {
    setEditingVehicle(vehicle);
    setFormOpen(true);
  }, []);

  const handleDelete = useCallback(
    async (vehicle: PolygonVehicleItem) => {
      const ok = await confirm({
        title: `Удалить автомобиль ${vehicle.license_number}?`,
        message:
          'Записи взвешиваний сохранятся в журнале, но номер перестанет передаваться на весовые.',
        confirmLabel: 'Удалить',
        cancelLabel: 'Отмена',
        danger: true,
      });
      if (!ok) return;

      setDeletingId(vehicle.id);
      try {
        await dispatch(deletePolygonVehicle(vehicle.id));
        toast.success(`Автомобиль ${vehicle.license_number} удалён`);
        void dispatch(fetchPolygonOrganizations());
        if (vehicles.length === 1 && page > 1) {
          setPage((prev) => Math.max(1, prev - 1));
        } else {
          load();
        }
      } catch {
        // apiFetch уже показал тост
      } finally {
        setDeletingId(null);
      }
    },
    [confirm, dispatch, load, page, vehicles.length],
  );

  const selectedPolygonName = polygons.find(
    (p) => String(p.id) === filters.polygonId,
  )?.name;

  const selectedOrgName = organizations.find(
    (o) => String(o.id) === filters.organizationId,
  )?.name;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex w-full flex-col gap-1.5 sm:w-72">
          <Label>Поиск</Label>
          <SearchField
            aria-label="Поиск автомобиля"
            className="w-full"
            value={searchDraft}
            variant="primary"
            onChange={setSearchDraft}
          >
            <SearchField.Group className="w-full">
              <SearchField.SearchIcon />
              <SearchField.Input className="w-full" placeholder="Номер, модель или тип ТС" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>

        <div className="flex w-full flex-col gap-1.5 sm:w-72">
          <Label>Полигон</Label>
          <Select
            aria-label="Фильтр по полигону"
            className="w-full"
            placeholder="Все полигоны"
            value={filters.polygonId || ALL_FILTER_KEY}
            onChange={(next: Key | null) => {
              const val = next ? String(next) : ALL_FILTER_KEY;
              setFilters((prev) => ({
                ...prev,
                polygonId: val === ALL_FILTER_KEY ? '' : val,
              }));
              setPage(1);
            }}
          >
            <Select.Trigger>
              <Select.Value>
                {filters.polygonId ? selectedPolygonName ?? 'Полигон' : 'Все полигоны'}
              </Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="max-h-80 rounded-xl">
              <ListBox>
                <ListBox.Item id={ALL_FILTER_KEY} textValue="Все полигоны">
                  — Все полигоны —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {polygons.map((p) => (
                  <ListBox.Item key={p.id} id={String(p.id)} textValue={p.name}>
                    {p.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <div className="flex w-full flex-col gap-1.5 sm:w-72">
          <Label>Организация</Label>
          <Select
            aria-label="Фильтр по организации"
            className="w-full"
            placeholder="Все организации"
            value={filters.organizationId || ALL_FILTER_KEY}
            onChange={(next: Key | null) => {
              const val = next ? String(next) : ALL_FILTER_KEY;
              setFilters((prev) => ({
                ...prev,
                organizationId: val === ALL_FILTER_KEY ? '' : val,
              }));
              setPage(1);
            }}
          >
            <Select.Trigger>
              <Select.Value>
                {filters.organizationId ? selectedOrgName ?? 'Организация' : 'Все организации'}
              </Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="max-h-80 rounded-xl">
              <ListBox>
                <ListBox.Item id={ALL_FILTER_KEY} textValue="Все организации">
                  — Все организации —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {organizations.map((o) => (
                  <ListBox.Item key={o.id} id={String(o.id)} textValue={o.name}>
                    {o.is_active ? o.name : `${o.name} (неактивна)`}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {hasFilters ? (
            <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          ) : null}
          <ButtonIcon
            isPending={vehiclesLoading}
            label="Обновить список ТС"
            size="md"
            variant="secondary"
            onPress={load}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          <Button size="sm" variant="secondary" onPress={() => setImportOpen(true)}>
            <FileArrowUp className="size-4" />
            Загрузить из файла
          </Button>
          <Button size="sm" variant="primary" onPress={handleCreate}>
            <Plus className="size-4" />
            Добавить автомобиль
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segment
          aria-label="Фильтр по статусу ТС"
          className="w-full sm:w-auto"
          selectedKey={filters.status || ALL_FILTER_KEY}
          size="sm"
          onSelectionChange={(key: Key) => {
            const val = String(key);
            setFilters((prev) => ({
              ...prev,
              status: val === ALL_FILTER_KEY ? '' : val,
            }));
            setPage(1);
          }}
        >
          {VEHICLE_STATUS_TABS.map((tab) => (
            <Segment.Item key={tab.value} className="min-w-fit flex-1 sm:flex-initial" id={tab.value}>
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        <p className="text-muted text-sm">
          Всего ТС:{' '}
          <strong className="text-foreground tabular-nums">
            {vehiclesPagination.total_items.toLocaleString('ru-RU')}
          </strong>
        </p>
      </div>

      {vehiclesError ? (
        <p className="text-danger text-sm" role="alert">
          {vehiclesError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {vehiclesLoading && vehicles.length === 0 ? (
          <TableSkeleton />
        ) : !vehiclesLoading && vehicles.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {hasFilters ? <FunnelXmark className="size-6" /> : <Car className="size-6" />}
              </EmptyState.Media>
              <EmptyState.Title>
                {hasFilters ? 'Автомобили не найдены' : 'Справочник номеров пуст'}
              </EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Измените условия поиска или сбросьте фильтры.'
                  : 'Добавьте госномера автомобилей и привяжите их к нужным полигонам — weigh-gate будет забирать активные номера отсюда.'}
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              {hasFilters ? (
                <Button size="sm" variant="secondary" onPress={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button size="sm" variant="secondary" onPress={() => setImportOpen(true)}>
                    <FileArrowUp className="size-4" />
                    Загрузить из файла
                  </Button>
                  <Button size="sm" variant="primary" onPress={handleCreate}>
                    <Plus className="size-4" />
                    Добавить автомобиль
                  </Button>
                </div>
              )}
            </EmptyState.Content>
          </EmptyState>
        ) : (
          <Table variant="primary" className="p-0">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Справочник автомобилей" className="w-full min-w-[1040px]">
                <Table.Header
                  className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
                  columns={COLUMNS}
                >
                  {(column) => (
                    <Table.Column
                      id={column.id}
                      className={column.className}
                      isRowHeader={column.id === 'plate'}
                    >
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {vehicles.map((v, idx) => (
                    <Table.Row
                      key={v.id}
                      id={String(v.id)}
                      className={idx === vehicles.length - 1 ? '[&_td]:border-b-0' : undefined}
                    >
                      <Table.Cell>
                        <span className="text-foreground font-mono text-sm font-semibold">
                          {v.license_number}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        {v.polygons.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {v.polygons.map((p) => (
                              <Chip key={p.id} color="accent" size="sm" variant="soft">
                                <Chip.Label className="max-w-[200px] truncate">{p.name}</Chip.Label>
                              </Chip>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted text-xs">Не назначены (только общий список)</span>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex flex-col gap-0.5 text-sm">
                          <span className="text-foreground">{v.model || '—'}</span>
                          {v.type ? <span className="text-muted text-xs">{v.type}</span> : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <span
                          className={
                            v.volume !== null
                              ? 'text-foreground text-sm whitespace-nowrap tabular-nums'
                              : 'text-muted text-sm'
                          }
                        >
                          {v.volume !== null
                            ? `${v.volume.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} м³`
                            : '—'}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span
                          className={
                            v.net_weight !== null
                              ? 'text-foreground text-sm whitespace-nowrap tabular-nums'
                              : 'text-muted text-sm'
                          }
                        >
                          {v.net_weight !== null
                            ? `${v.net_weight.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} кг`
                            : '—'}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex flex-col gap-0.5 text-sm">
                          <span className="text-foreground">
                            {v.organization
                              ? v.organization.is_active === false
                                ? `${v.organization.name} (неактивна)`
                                : v.organization.name
                              : '—'}
                          </span>
                          {v.driver ? (
                            <span className="text-muted text-xs">{formatDriverName(v.driver)}</span>
                          ) : null}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <Chip color={getVehicleStatusColor(v.status)} size="sm" variant="soft">
                          <Chip.Label>{v.status_label}</Chip.Label>
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-end gap-1">
                          <ButtonIcon
                            label="Редактировать"
                            size="sm"
                            variant="ghost"
                            onPress={() => handleEdit(v)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            isPending={deletingId === v.id}
                            label="Удалить"
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(v)}
                          >
                            <TrashBin className="text-danger size-4" />
                          </ButtonIcon>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </div>

      {vehiclesPagination.total_pages > 1 ? (
        <Pagination
          currentPage={vehiclesPagination.current_page}
          isLoading={vehiclesLoading}
          itemsPerPage={vehiclesPagination.items_per_page}
          totalItems={vehiclesPagination.total_items}
          totalPages={vehiclesPagination.total_pages}
          onPageChange={setPage}
        />
      ) : null}

      <VehicleFormDialog
        isOpen={formOpen}
        organizations={organizations}
        polygons={polygons}
        vehicle={editingVehicle}
        onOpenChange={setFormOpen}
        onSaved={() => {
          load();
          void dispatch(fetchPolygonOrganizations());
        }}
      />

      <VehiclesImportDialog
        isOpen={importOpen}
        polygons={polygons}
        onImported={load}
        onOpenChange={setImportOpen}
      />
    </div>
  );
}
