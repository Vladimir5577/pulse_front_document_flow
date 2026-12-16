'use client';

import {
  ArrowRotateRight,
  Car,
  FunnelXmark,
  Pencil,
  Plus,
  TrashBin,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, SearchField, Skeleton, Table } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygons } from '@/redux/polygons/polygonsThunk';
import {
  deleteTkoMachineryVehicle,
  fetchTkoMachineryVehicles,
} from '@/redux/tkoFill/tkoFillThunk';
import type { TkoMachineryVehicleItem } from '@/types/features/tkoFill';

import { ALL_FILTER_KEY, MACHINERY_ACTIVITY_TABS } from './constants';
import { MachineryVehicleFormDialog } from './MachineryVehicleFormDialog';

const COLUMNS = [
  { id: 'name', name: 'Название', className: 'min-w-[220px]' },
  { id: 'default_polygons', name: 'По умолчанию на полигонах', className: 'min-w-[220px]' },
  { id: 'sort_order', name: 'Порядок', className: 'w-[100px]' },
  { id: 'works_count', name: 'Записей', className: 'w-[100px]' },
  { id: 'status', name: 'Статус', className: 'w-[130px]' },
  { id: 'actions', name: '', className: 'w-[96px]' },
] as const;

function TableSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3" aria-hidden>
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 py-2">
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-5 w-36 rounded-full" />
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TkoMachineryVehiclesTab() {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const { machineryVehicles, machineryVehiclesLoading, machineryVehiclesError } = useAppSelector(
    (state) => state.tkoFill,
  );
  const { polygons } = useAppSelector((state) => state.polygons);

  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<string>(ALL_FILTER_KEY);
  const [editingVehicle, setEditingVehicle] = useState<TkoMachineryVehicleItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const refresh = useCallback(() => {
    void dispatch(fetchTkoMachineryVehicles());
  }, [dispatch]);

  useEffect(() => {
    refresh();
    void dispatch(fetchPolygons());
  }, [dispatch, refresh]);

  const polygonNameById = useMemo(
    () => new Map(polygons.map((p) => [p.id, p.name])),
    [polygons],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return machineryVehicles.filter((item) => {
      if (activityFilter === 'active' && !item.is_active) return false;
      if (activityFilter === 'inactive' && item.is_active) return false;
      if (!q) return true;
      return item.name.toLowerCase().includes(q);
    });
  }, [activityFilter, machineryVehicles, search]);

  const hasFilters = Boolean(search.trim() || activityFilter !== ALL_FILTER_KEY);

  const handleResetFilters = useCallback(() => {
    setSearch('');
    setActivityFilter(ALL_FILTER_KEY);
  }, []);

  const handleCreate = useCallback(() => {
    setEditingVehicle(null);
    setFormOpen(true);
  }, []);

  const handleEdit = useCallback((item: TkoMachineryVehicleItem) => {
    setEditingVehicle(item);
    setFormOpen(true);
  }, []);

  const handleDelete = useCallback(
    async (item: TkoMachineryVehicleItem) => {
      if (item.works_count > 0) return;

      const ok = await confirm({
        title: `Удалить вид техники «${item.name}»?`,
        message: 'Запись будет безвозвратно удалена из справочника видов техники.',
        confirmLabel: 'Удалить',
        cancelLabel: 'Отмена',
        danger: true,
      });
      if (!ok) return;

      setDeletingId(item.id);
      try {
        await dispatch(deleteTkoMachineryVehicle(item.id));
        toast.success(`Вид техники «${item.name}» удалён`);
        refresh();
      } catch {
        // apiFetch уже показал тост
      } finally {
        setDeletingId(null);
      }
    },
    [confirm, dispatch, refresh],
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField
          aria-label="Поиск вида техники"
          className="w-full sm:w-80"
          value={search}
          variant="primary"
          onChange={setSearch}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder="Название вида техники" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {hasFilters ? (
            <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          ) : null}
          <ButtonIcon
            isPending={machineryVehiclesLoading}
            label="Обновить список видов техники"
            size="md"
            variant="secondary"
            onPress={refresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          <Button size="sm" variant="primary" onPress={handleCreate}>
            <Plus className="size-4" />
            Добавить вид техники
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segment
          aria-label="Фильтр по активности видов техники"
          className="w-full sm:w-auto"
          selectedKey={activityFilter}
          size="sm"
          onSelectionChange={(key: Key) => setActivityFilter(String(key))}
        >
          {MACHINERY_ACTIVITY_TABS.map((tab) => (
            <Segment.Item
              key={tab.value}
              className="min-w-fit flex-1 sm:flex-initial"
              id={tab.value}
            >
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        <p className="text-muted text-sm">
          {hasFilters ? (
            <>
              Показано:{' '}
              <strong className="text-foreground tabular-nums">
                {filtered.length.toLocaleString('ru-RU')}
              </strong>{' '}
              из{' '}
              <strong className="text-foreground tabular-nums">
                {machineryVehicles.length.toLocaleString('ru-RU')}
              </strong>
            </>
          ) : (
            <>
              Всего видов техники:{' '}
              <strong className="text-foreground tabular-nums">
                {machineryVehicles.length.toLocaleString('ru-RU')}
              </strong>
            </>
          )}
        </p>
      </div>

      {machineryVehiclesError ? (
        <p className="text-danger text-sm" role="alert">
          {machineryVehiclesError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {machineryVehiclesLoading && machineryVehicles.length === 0 ? (
          <TableSkeleton />
        ) : !machineryVehiclesLoading && filtered.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {hasFilters ? <FunnelXmark className="size-6" /> : <Car className="size-6" />}
              </EmptyState.Media>
              <EmptyState.Title>
                {hasFilters ? 'Виды техники не найдены' : 'Справочник видов техники пуст'}
              </EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Измените условия поиска или сбросьте фильтры.'
                  : 'Добавьте виды техники, чтобы учитывать часы их работы в суточной отчётности.'}
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              {hasFilters ? (
                <Button size="sm" variant="secondary" onPress={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              ) : (
                <Button size="sm" variant="primary" onPress={handleCreate}>
                  <Plus className="size-4" />
                  Добавить вид техники
                </Button>
              )}
            </EmptyState.Content>
          </EmptyState>
        ) : (
          <Table variant="primary" className="p-0">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content
                aria-label="Справочник видов техники ТКО"
                className="w-full min-w-[780px]"
              >
                <Table.Header
                  className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
                  columns={COLUMNS}
                >
                  {(column) => (
                    <Table.Column
                      id={column.id}
                      className={column.className}
                      isRowHeader={column.id === 'name'}
                    >
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {filtered.map((item, idx) => (
                    <Table.Row
                      key={item.id}
                      id={String(item.id)}
                      className={idx === filtered.length - 1 ? '[&_td]:border-b-0' : undefined}
                    >
                      <Table.Cell>
                        <span className="text-foreground text-sm font-medium">{item.name}</span>
                      </Table.Cell>
                      <Table.Cell>
                        {item.default_polygon_ids.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.default_polygon_ids.map((pid) => (
                              <Chip key={pid} color="accent" size="sm" variant="soft">
                                <Chip.Label>{polygonNameById.get(pid) ?? `#${pid}`}</Chip.Label>
                              </Chip>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted text-sm">—</span>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-foreground font-mono text-sm tabular-nums">
                          {item.sort_order}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <span className="text-foreground text-sm tabular-nums">
                          {item.works_count}
                        </span>
                      </Table.Cell>
                      <Table.Cell>
                        <Chip color={item.is_active ? 'success' : 'default'} size="sm" variant="soft">
                          <Chip.Label>{item.is_active ? 'Активна' : 'Неактивна'}</Chip.Label>
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-end gap-1">
                          <ButtonIcon
                            label="Редактировать"
                            size="sm"
                            variant="ghost"
                            onPress={() => handleEdit(item)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            isDisabled={item.works_count > 0}
                            isPending={deletingId === item.id}
                            label={
                              item.works_count > 0
                                ? 'Нельзя удалить: есть внесённые часы'
                                : 'Удалить'
                            }
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(item)}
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

      <MachineryVehicleFormDialog
        isOpen={formOpen}
        polygons={polygons}
        vehicle={editingVehicle}
        onOpenChange={setFormOpen}
        onSaved={refresh}
      />
    </div>
  );
}
