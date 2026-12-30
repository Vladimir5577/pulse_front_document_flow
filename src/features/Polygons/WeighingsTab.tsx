'use client';

import {
  ArrowRotateRight,
  Camera,
  Car,
  FunnelXmark,
  GeoPolygons,
  Pencil,
  TrashBin,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, SearchField, Select, Skeleton, Table } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  deletePolygonWeighing,
  fetchPolygons,
  fetchPolygonVehicle,
  fetchPolygonWeighings,
} from '@/redux/polygons/polygonsThunk';
import type {
  PolygonVehicleItem,
  PolygonWeighingFilters,
  PolygonWeighingItem,
} from '@/types/features/polygons';

import {
  ALL_FILTER_KEY,
  DEFAULT_PAGE_SIZE,
  WEIGHING_DIRECTORY_TABS,
} from './constants';
import {
  buildWeighingPhotoUrl,
  formatDateTimeRu,
  formatWeightKg,
  formatWeightTonnes,
} from './utils';
import { VehicleFormDialog } from './VehicleFormDialog';
import { WeighingEditDialog } from './WeighingEditDialog';

const EMPTY_FILTERS: PolygonWeighingFilters = {
  polygonId: '',
  dateFrom: '',
  dateTo: '',
  plate: '',
  hasVehicle: '',
};

const BASE_COLUMNS = [
  { id: 'weighedAt', name: 'Дата и время', className: 'w-[170px]' },
  { id: 'polygon', name: 'Полигон', className: 'min-w-[200px]' },
  { id: 'weight', name: 'Полный вес', className: 'w-[140px]' },
  { id: 'netWeight', name: 'Нетто груза', className: 'w-[140px]' },
  { id: 'volume', name: 'Объём кузова', className: 'w-[130px]' },
  { id: 'density', name: 'Нетто/Объём', className: 'w-[140px]' },
  { id: 'plate', name: 'Госномер', className: 'w-[200px]' },
  { id: 'status', name: 'Справочник', className: 'w-[170px]' },
] as const;

function TableSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3" aria-hidden>
      {Array.from({ length: 8 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 py-2">
          <Skeleton className="h-4 w-32 rounded" />
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-4 w-24 rounded" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function WeighingsTab() {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const isAdmin = userRoles.includes('ROLE_ADMIN');
  const {
    polygons,
    organizations,
    weighings,
    weighingsSummary,
    weighingsPagination,
    weighingsLoading,
    weighingsError,
  } = useAppSelector((state) => state.polygons);

  const columns = useMemo(
    () => [
      ...BASE_COLUMNS,
      { id: 'actions', name: '', className: isAdmin ? 'w-[128px]' : 'w-[56px]' },
    ],
    [isAdmin],
  );

  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<PolygonWeighingFilters>(EMPTY_FILTERS);
  const [plateDraft, setPlateDraft] = useState('');
  const [editingWeighing, setEditingWeighing] = useState<PolygonWeighingItem | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<PolygonVehicleItem | null>(null);
  const [loadingVehicleWeighingId, setLoadingVehicleWeighingId] = useState<number | null>(null);
  const [photoWeighing, setPhotoWeighing] = useState<PolygonWeighingItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    if (plateDraft === filters.plate) return;
    const timer = window.setTimeout(() => {
      setFilters((prev) => ({ ...prev, plate: plateDraft }));
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.plate, plateDraft]);

  const load = useCallback(() => {
    void dispatch(
      fetchPolygonWeighings({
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
    filters.polygonId ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.plate.trim() ||
      filters.hasVehicle,
  );

  const handleResetFilters = useCallback(() => {
    setPlateDraft('');
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }, []);

  const handleEditVehicle = useCallback(
    async (item: PolygonWeighingItem) => {
      if (!item.vehicle || loadingVehicleWeighingId !== null) return;
      setLoadingVehicleWeighingId(item.id);
      try {
        const vehicle = await dispatch(fetchPolygonVehicle(item.vehicle.id));
        setEditingVehicle(vehicle);
      } catch {
        // apiFetch уже показал тост с ошибкой
      } finally {
        setLoadingVehicleWeighingId(null);
      }
    },
    [dispatch, loadingVehicleWeighingId],
  );

  const handleDelete = useCallback(
    async (item: PolygonWeighingItem) => {
      const ok = await confirm({
        title: 'Удалить запись взвешивания?',
        message: `${item.plate} · ${formatWeightKg(item.weight_kg)} (${formatDateTimeRu(item.weighed_at)}). Это действие нельзя отменить.`,
        confirmLabel: 'Удалить',
        cancelLabel: 'Отмена',
        danger: true,
      });
      if (!ok) return;

      setDeletingId(item.id);
      try {
        await dispatch(deletePolygonWeighing(item.id));
        toast.success('Запись взвешивания удалена');
        if (weighings.length === 1 && page > 1) {
          setPage((prev) => Math.max(1, prev - 1));
        } else {
          load();
        }
        void dispatch(fetchPolygons());
      } catch {
        // apiFetch уже показал тост с ошибкой
      } finally {
        setDeletingId(null);
      }
    },
    [confirm, dispatch, load, page, weighings.length],
  );

  const selectedPolygonName = polygons.find(
    (p) => String(p.id) === filters.polygonId,
  )?.name;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <Label>Полигон</Label>
          <Select
            aria-label="Полигон"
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

        <div className="flex flex-col gap-1.5">
          <Label>Госномер</Label>
          <SearchField
            aria-label="Поиск по госномеру"
            className="w-full"
            value={plateDraft}
            variant="primary"
            onChange={setPlateDraft}
          >
            <SearchField.Group className="w-full">
              <SearchField.SearchIcon />
              <SearchField.Input className="w-full" placeholder="Например, Т337ЕХ180" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Дата от</Label>
          <DocumentsFlowDateFilter
            aria-label="Дата от"
            value={filters.dateFrom}
            onChange={(value) => {
              setFilters((prev) => ({ ...prev, dateFrom: value }));
              setPage(1);
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Дата до</Label>
          <DocumentsFlowDateFilter
            aria-label="Дата до"
            value={filters.dateTo}
            onChange={(value) => {
              setFilters((prev) => ({ ...prev, dateTo: value }));
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segment
          aria-label="Фильтр по справочнику"
          className="w-full sm:w-auto"
          selectedKey={filters.hasVehicle || ALL_FILTER_KEY}
          size="sm"
          onSelectionChange={(key: Key) => {
            const val = String(key);
            setFilters((prev) => ({
              ...prev,
              hasVehicle:
                val === 'true' ? 'true' : val === 'false' ? 'false' : '',
            }));
            setPage(1);
          }}
        >
          {WEIGHING_DIRECTORY_TABS.map((tab) => (
            <Segment.Item key={tab.value} className="min-w-fit flex-1 sm:flex-initial" id={tab.value}>
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          <div className="border-border bg-surface flex items-center gap-3 rounded-xl border px-3 py-1.5 text-sm">
            <span className="text-muted">
              Записей:{' '}
              <strong className="text-foreground tabular-nums">
                {weighingsSummary.total_count.toLocaleString('ru-RU')}
              </strong>
            </span>
            <span className="text-border">|</span>
            <span className="text-muted">
              Сумма:{' '}
              <strong className="text-foreground tabular-nums">
                {formatWeightKg(weighingsSummary.total_weight_kg)}
              </strong>{' '}
              <span className="text-xs tabular-nums">
                ({formatWeightTonnes(weighingsSummary.total_weight_kg)})
              </span>
            </span>
          </div>

          {hasFilters ? (
            <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          ) : null}

          <ButtonIcon
            isPending={weighingsLoading}
            label="Обновить взвешивания"
            size="md"
            variant="secondary"
            onPress={load}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
        </div>
      </div>

      {weighingsError ? (
        <p className="text-danger text-sm" role="alert">
          {weighingsError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {weighingsLoading && weighings.length === 0 ? (
          <TableSkeleton />
        ) : !weighingsLoading && weighings.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {hasFilters ? (
                  <FunnelXmark className="size-6" />
                ) : (
                  <GeoPolygons className="size-6" />
                )}
              </EmptyState.Media>
              <EmptyState.Title>
                {hasFilters ? 'По фильтрам взвешиваний нет' : 'Взвешиваний пока нет'}
              </EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Измените условия фильтрации или сбросьте фильтры.'
                  : 'Как только weigh-gate на полигоне отправит данные о проезде, они появятся в этом журнале.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {hasFilters ? (
              <EmptyState.Content>
                <Button size="sm" variant="secondary" onPress={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : (
          <Table variant="primary" className="p-0">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Журнал взвешиваний" className="w-full min-w-[1180px]">
                <Table.Header
                  className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
                  columns={columns}
                >
                  {(column) => (
                    <Table.Column
                      id={column.id}
                      className={column.className}
                      isRowHeader={column.id === 'weighedAt'}
                    >
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {weighings.map((item, idx) => {
                    const netKg =
                      item.vehicle?.net_weight != null
                        ? Math.round((item.weight_kg - item.vehicle.net_weight) * 1000) / 1000
                        : null;
                    const density =
                      netKg !== null && item.vehicle?.volume != null && item.vehicle.volume > 0
                        ? netKg / item.vehicle.volume
                        : null;

                    return (
                      <Table.Row
                        key={item.id}
                        id={String(item.id)}
                        className={idx === weighings.length - 1 ? '[&_td]:border-b-0' : undefined}
                      >
                        <Table.Cell>
                          <span className="whitespace-nowrap font-mono text-xs tabular-nums">
                            {formatDateTimeRu(item.weighed_at)}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm font-medium">
                            {item.polygon?.name ?? '—'}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground font-mono text-sm font-semibold whitespace-nowrap tabular-nums">
                            {formatWeightKg(item.weight_kg)}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          {netKg !== null && item.vehicle?.net_weight != null ? (
                            <span
                              className={
                                netKg < 0
                                  ? 'text-danger font-mono text-sm font-semibold whitespace-nowrap tabular-nums'
                                  : 'text-foreground font-mono text-sm font-semibold whitespace-nowrap tabular-nums'
                              }
                              title={`Полный вес ${formatWeightKg(item.weight_kg)} − масса нетто ТС ${formatWeightKg(item.vehicle.net_weight)}`}
                            >
                              {formatWeightKg(netKg)}
                            </span>
                          ) : (
                            <span className="text-muted text-sm">—</span>
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          <span
                            className={
                              item.vehicle?.volume != null
                                ? 'text-foreground text-sm whitespace-nowrap tabular-nums'
                                : 'text-muted text-sm'
                            }
                          >
                            {item.vehicle?.volume != null
                              ? `${item.vehicle.volume.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} м³`
                              : '—'}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          {density !== null && netKg !== null && item.vehicle?.volume != null ? (
                            <span
                              className={
                                density < 0
                                  ? 'text-danger font-mono text-sm whitespace-nowrap tabular-nums'
                                  : 'text-foreground font-mono text-sm whitespace-nowrap tabular-nums'
                              }
                              title={`${formatWeightKg(netKg)} / ${item.vehicle.volume.toLocaleString('ru-RU', { maximumFractionDigits: 3 })} м³`}
                            >
                              {density.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} кг/м³
                            </span>
                          ) : (
                            <span className="text-muted text-sm">—</span>
                          )}
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center gap-1.5">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-foreground font-mono text-sm font-semibold">
                                {item.plate}
                              </span>
                              {item.vehicle && (item.vehicle.model || item.vehicle.type) ? (
                                <span className="text-muted text-xs">
                                  {[item.vehicle.model, item.vehicle.type].filter(Boolean).join(' · ')}
                                </span>
                              ) : null}
                            </div>
                            {item.has_photo ? (
                              <ButtonIcon
                                label="Посмотреть фото"
                                size="sm"
                                variant="ghost"
                                onPress={() => setPhotoWeighing(item)}
                              >
                                <Camera className="text-accent size-4" />
                              </ButtonIcon>
                            ) : null}
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          {(() => {
                            const isUnrecognized = item.plate.toUpperCase() === 'UNKNOWN';
                            const color = isUnrecognized
                              ? 'danger'
                              : item.vehicle !== null
                                ? 'success'
                                : 'warning';
                            const label = isUnrecognized
                              ? 'Нераспознан'
                              : item.vehicle !== null
                                ? 'В справочнике'
                                : 'Нет в справочнике';
                            return (
                              <Chip color={color} size="sm" variant="soft">
                                <Chip.Label>{label}</Chip.Label>
                              </Chip>
                            );
                          })()}
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex items-center justify-end gap-1">
                            <ButtonIcon
                              isDisabled={
                                item.vehicle === null ||
                                (loadingVehicleWeighingId !== null &&
                                  loadingVehicleWeighingId !== item.id)
                              }
                              isPending={loadingVehicleWeighingId === item.id}
                              label={
                                item.vehicle !== null
                                  ? 'Редактировать ТС'
                                  : 'ТС нет в справочнике'
                              }
                              size="sm"
                              variant="ghost"
                              onPress={() => void handleEditVehicle(item)}
                            >
                              <Car className="size-4" />
                            </ButtonIcon>
                            {isAdmin ? (
                              <>
                                <ButtonIcon
                                  label="Редактировать взвешивание"
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => setEditingWeighing(item)}
                                >
                                  <Pencil className="size-4" />
                                </ButtonIcon>
                                <ButtonIcon
                                  isPending={deletingId === item.id}
                                  label="Удалить взвешивание"
                                  size="sm"
                                  variant="ghost"
                                  onPress={() => void handleDelete(item)}
                                >
                                  <TrashBin className="text-danger size-4" />
                                </ButtonIcon>
                              </>
                            ) : null}
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </div>

      {weighingsPagination.total_pages > 1 ? (
        <Pagination
          currentPage={weighingsPagination.current_page}
          isLoading={weighingsLoading}
          itemsPerPage={weighingsPagination.items_per_page}
          totalItems={weighingsPagination.total_items}
          totalPages={weighingsPagination.total_pages}
          onPageChange={setPage}
        />
      ) : null}

      <WeighingEditDialog
        weighing={editingWeighing}
        onClose={() => setEditingWeighing(null)}
        onSaved={load}
      />

      <VehicleFormDialog
        isOpen={editingVehicle !== null}
        organizations={organizations}
        polygons={polygons}
        vehicle={editingVehicle}
        onOpenChange={(open) => {
          if (!open) setEditingVehicle(null);
        }}
        onSaved={load}
      />

      <DialogImagePreview
        filename={photoWeighing ? `weighing-${photoWeighing.id}.jpg` : 'weighing.jpg'}
        heading={
          photoWeighing
            ? `${photoWeighing.plate} · ${formatWeightKg(photoWeighing.weight_kg)} (${formatDateTimeRu(photoWeighing.weighed_at)})`
            : undefined
        }
        isOpen={photoWeighing !== null}
        url={photoWeighing ? buildWeighingPhotoUrl(photoWeighing.id) : undefined}
        onOpenChange={(open) => {
          if (!open) setPhotoWeighing(null);
        }}
      />
    </div>
  );
}
