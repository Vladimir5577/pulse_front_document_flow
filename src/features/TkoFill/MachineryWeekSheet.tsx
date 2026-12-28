'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { ChevronDown, Grip, Pencil, Plus, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Chip, Input, Label, Spinner, Switch, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygons } from '@/redux/polygons/polygonsThunk';
import {
  fetchTkoMachineryVehicles,
  saveTkoMachineryVehicle,
} from '@/redux/tkoFill/tkoFillThunk';
import type { PolygonItem } from '@/types/features/polygons';
import type {
  TkoMachineryVehicleItem,
  TkoMachineryVehicleWritePayload,
  TkoWeekMachineryRow,
} from '@/types/features/tkoFill';

type MachineryInlineEditFormProps = {
  vehicle: TkoMachineryVehicleItem;
  polygons: PolygonItem[];
  saving: boolean;
  onCancel: () => void;
  onSave: (payload: TkoMachineryVehicleWritePayload) => Promise<void>;
};

function MachineryInlineEditForm({
  vehicle,
  polygons,
  saving,
  onCancel,
  onSave,
}: MachineryInlineEditFormProps) {
  const [name, setName] = useState(vehicle.name);
  const [isActive, setIsActive] = useState(vehicle.is_active);
  const [defaultPolygonIds, setDefaultPolygonIds] = useState<number[]>(
    vehicle.default_polygon_ids ?? [],
  );

  const selectedPolygonSet = useMemo(
    () => new Set(defaultPolygonIds),
    [defaultPolygonIds],
  );

  const selectablePolygons = useMemo(
    () =>
      polygons
        .filter((polygon) => polygon.is_active || selectedPolygonSet.has(polygon.id))
        .sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [polygons, selectedPolygonSet],
  );

  const togglePolygon = useCallback((polygonId: number, checked: boolean) => {
    setDefaultPolygonIds((prev) => {
      const exists = prev.includes(polygonId);
      if (checked && !exists) return [...prev, polygonId];
      if (!checked && exists) return prev.filter((id) => id !== polygonId);
      return prev;
    });
  }, []);

  const trimmedName = name.trim();
  const isDirty = useMemo(() => {
    if (trimmedName !== vehicle.name.trim()) return true;
    if (isActive !== vehicle.is_active) return true;

    const initialPolygonIds = vehicle.default_polygon_ids ?? [];
    if (initialPolygonIds.length !== defaultPolygonIds.length) return true;
    const initialPolygonSet = new Set(initialPolygonIds);
    return defaultPolygonIds.some((id) => !initialPolygonSet.has(id));
  }, [defaultPolygonIds, isActive, trimmedName, vehicle]);
  const canSubmit = trimmedName.length > 0 && isDirty && !saving;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;
    await onSave({
      name: trimmedName,
      sort_order: vehicle.sort_order,
      is_active: isActive,
      default_polygon_ids: defaultPolygonIds,
    });
  }, [canSubmit, defaultPolygonIds, isActive, onSave, trimmedName, vehicle.sort_order]);

  return (
    <div className="border-separator bg-default/20 flex min-h-0 flex-1 flex-col gap-2 border-t px-2.5 py-2.5">
      <TextField className="shrink-0" isRequired>
        <Label className="text-xs">Название</Label>
        <Input
          fullWidth
          maxLength={255}
          placeholder="Например, Бульдозер Б10М"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </TextField>

      <div className="border-border bg-surface flex shrink-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5">
        <div className="min-w-0">
          <div className="text-foreground text-xs font-medium">Активна</div>
          <div className="text-muted text-[11px] leading-snug">
            Неактивные скрыты из добавления в новых неделях
          </div>
        </div>
        <Switch aria-label="Активна" isSelected={isActive} onChange={setIsActive}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      </div>

      <div className="border-border bg-surface flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
        <div className="flex shrink-0 items-start justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <div className="text-foreground text-xs font-medium">
              По умолчанию для полигонов
            </div>
            <div className="text-muted text-[11px] leading-snug">
              Подставляется в пустую неделю выбранных полигонов
            </div>
          </div>
          {selectablePolygons.length > 0 ? (
            <div className="flex shrink-0 items-center gap-2 text-[11px]">
              <button
                className="text-accent cursor-pointer hover:underline"
                type="button"
                onClick={() =>
                  setDefaultPolygonIds(
                    selectablePolygons.filter((polygon) => polygon.is_active).map((p) => p.id),
                  )
                }
              >
                Все
              </button>
              {defaultPolygonIds.length > 0 ? (
                <button
                  className="text-muted hover:text-foreground cursor-pointer hover:underline"
                  type="button"
                  onClick={() => setDefaultPolygonIds([])}
                >
                  Сбросить
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {selectablePolygons.length === 0 ? (
          <p className="text-muted border-separator border-t px-3 py-2 text-sm">
            Нет доступных полигонов.
          </p>
        ) : (
          <div className="border-separator min-h-0 flex-1 overflow-y-auto border-t">
            {selectablePolygons.map((polygon) => (
              <div key={polygon.id} className="border-separator border-b last:border-b-0">
                <Checkbox
                  className="w-full cursor-pointer"
                  isSelected={selectedPolygonSet.has(polygon.id)}
                  onChange={(checked) => togglePolygon(polygon.id, checked)}
                >
                  <Checkbox.Content className="flex w-full items-center gap-2 px-3 py-1.5">
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="text-foreground min-w-0 flex-1 text-sm leading-tight">
                      {polygon.name}
                      {!polygon.is_active ? (
                        <span className="text-muted ms-1 text-[11px]">(неактивен)</span>
                      ) : null}
                    </span>
                  </Checkbox.Content>
                </Checkbox>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        <Button isDisabled={saving} size="sm" type="button" variant="tertiary" onPress={onCancel}>
          Отмена
        </Button>
        <Button
          isDisabled={!canSubmit}
          size="sm"
          type="button"
          variant="primary"
          onPress={() => void handleSubmit()}
        >
          {saving ? <Spinner color="current" size="sm" /> : null}
          ОК
        </Button>
      </div>
    </div>
  );
}

type SortableMachineryRowProps = {
  item: TkoWeekMachineryRow;
  index: number;
  canDrag: boolean;
  canEdit: boolean;
  isEditing: boolean;
  editingVehicle: TkoMachineryVehicleItem | null;
  polygons: PolygonItem[];
  savingEdit: boolean;
  onToggleEdit: (id: number) => void;
  onRemove: (id: number) => void;
  onCancelEdit: () => void;
  onSaveEdit: (vehicleId: number, payload: TkoMachineryVehicleWritePayload) => Promise<void>;
};

function SortableMachineryRow({
  item,
  index,
  canDrag,
  canEdit,
  isEditing,
  editingVehicle,
  polygons,
  savingEdit,
  onToggleEdit,
  onRemove,
  onCancelEdit,
  onSaveEdit,
}: SortableMachineryRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: item.id,
    index,
    type: 'week-machinery',
    accept: 'week-machinery',
    group: 'week-machinery-list',
    disabled: !canDrag || isEditing,
    transition: { duration: 150 },
  });

  return (
    <div
      ref={ref}
      className={cn(
        'border-separator border-b last:border-b-0',
        isEditing && 'flex min-h-0 flex-1 flex-col',
        isDragging && 'bg-accent/10 opacity-60',
      )}
    >
      <div className="bg-surface flex shrink-0 items-center gap-1 px-2 py-1.5">
        <button
          ref={handleRef}
          aria-label={`Переместить «${item.name}»`}
          className={cn(
            'text-muted inline-flex size-6 shrink-0 touch-none items-center justify-center rounded-md transition-colors',
            canDrag && !isEditing
              ? 'hover:bg-default/50 hover:text-foreground cursor-grab active:cursor-grabbing'
              : 'cursor-not-allowed opacity-35',
          )}
          disabled={!canDrag || isEditing}
          title={
            canDrag && !isEditing
              ? 'Перетащите для изменения порядка'
              : isEditing
                ? 'Сверните редактирование, чтобы перемещать'
                : undefined
          }
          type="button"
        >
          <Grip className="size-3.5" />
        </button>

        <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
          {item.name}
        </span>

        {!item.is_active ? (
          <Chip color="default" size="sm" variant="soft">
            <Chip.Label>Неактивна</Chip.Label>
          </Chip>
        ) : null}

        <button
          aria-expanded={isEditing}
          aria-label={`${isEditing ? 'Свернуть' : 'Развернуть'} редактирование «${item.name}»`}
          className={cn(
            'text-muted hover:bg-default/60 hover:text-foreground inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35',
            isEditing && 'bg-default/60 text-accent',
          )}
          disabled={!canEdit}
          title={canEdit ? 'Редактировать вид техники' : 'Загрузка...'}
          type="button"
          onClick={() => onToggleEdit(item.id)}
        >
          {isEditing ? (
            <ChevronDown aria-hidden="true" className="size-3.5" />
          ) : (
            <Pencil aria-hidden="true" className="size-3.5" />
          )}
        </button>

        <ButtonIcon
          label={`Убрать «${item.name}» из недели`}
          size="sm"
          tooltip="Убрать из недели"
          type="button"
          variant="ghost"
          onPress={() => onRemove(item.id)}
        >
          <Xmark className="text-danger size-4" />
        </ButtonIcon>
      </div>

      {isEditing && editingVehicle ? (
        <MachineryInlineEditForm
          key={editingVehicle.id}
          saving={savingEdit}
          vehicle={editingVehicle}
          polygons={polygons}
          onCancel={onCancelEdit}
          onSave={(payload) => onSaveEdit(editingVehicle.id, payload)}
        />
      ) : null}
    </div>
  );
}

type MachineryWeekSheetProps = {
  isOpen: boolean;
  polygonName: string | null;
  weekLabel: string | null;
  allVehicles: TkoMachineryVehicleItem[];
  loading: boolean;
  machineryRows: TkoWeekMachineryRow[];
  onChangeRows: (nextRows: TkoWeekMachineryRow[]) => void;
  onOpenChange: (open: boolean) => void;
};

export function MachineryWeekSheet({
  isOpen,
  polygonName,
  weekLabel,
  allVehicles,
  loading,
  machineryRows,
  onChangeRows,
  onOpenChange,
}: MachineryWeekSheetProps) {
  const dispatch = useAppDispatch();
  const polygons = useAppSelector((state) => state.polygons.polygons);

  const [search, setSearch] = useState('');
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingEditId, setSavingEditId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) return;
    setSearch('');
    setCatalogOpen(false);
    setEditingId(null);
    setSavingEditId(null);
  }, [isOpen]);

  const selectedIdSet = useMemo(
    () => new Set(machineryRows.map((row) => row.id)),
    [machineryRows],
  );

  const vehicleById = useMemo(
    () => new Map(allVehicles.map((vehicle) => [vehicle.id, vehicle])),
    [allVehicles],
  );

  const query = search.trim();
  const queryLower = query.toLowerCase();
  const hasAnyActiveInCatalog = useMemo(
    () => allVehicles.some((vehicle) => vehicle.is_active),
    [allVehicles],
  );

  const availableVehicles = useMemo(
    () =>
      allVehicles.filter(
        (vehicle) => vehicle.is_active && !selectedIdSet.has(vehicle.id),
      ),
    [allVehicles, selectedIdSet],
  );

  const filteredVehicles = useMemo(
    () =>
      availableVehicles.filter(
        (vehicle) => !queryLower || vehicle.name.toLowerCase().includes(queryLower),
      ),
    [availableVehicles, queryLower],
  );

  const exactMatch = useMemo(
    () =>
      queryLower
        ? allVehicles.find((vehicle) => vehicle.name.trim().toLowerCase() === queryLower)
        : undefined,
    [allVehicles, queryLower],
  );

  const canCreate = query.length > 0 && !exactMatch;

  const handleAdd = useCallback(
    (vehicle: TkoMachineryVehicleItem) => {
      if (!vehicle.is_active || selectedIdSet.has(vehicle.id)) return;
      onChangeRows([
        ...machineryRows,
        {
          id: vehicle.id,
          name: vehicle.name,
          is_active: vehicle.is_active,
          sort_order: machineryRows.length,
        },
      ]);
      setSearch('');
    },
    [machineryRows, onChangeRows, selectedIdSet],
  );

  const handleRemove = useCallback(
    (id: number) => {
      if (editingId === id) setEditingId(null);
      onChangeRows(machineryRows.filter((item) => item.id !== id));
    },
    [editingId, machineryRows, onChangeRows],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled) return;
      const { source } = event.operation;
      if (!source || !isSortable(source)) return;

      const vehicleId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = machineryRows.findIndex((item) => item.id === vehicleId);

      if (
        Number.isNaN(vehicleId) ||
        oldIndex === -1 ||
        newIndex < 0 ||
        newIndex >= machineryRows.length ||
        oldIndex === newIndex
      ) {
        return;
      }

      const next = [...machineryRows];
      const [moved] = next.splice(oldIndex, 1);
      if (!moved) return;
      next.splice(newIndex, 0, moved);
      onChangeRows(next);
    },
    [machineryRows, onChangeRows],
  );

  const handleCreate = useCallback(async () => {
    const name = query.trim();
    if (!name || creating || exactMatch) return;

    setCreating(true);
    try {
      const response = await dispatch(
        saveTkoMachineryVehicle(null, {
          name,
          is_active: true,
          sort_order: 0,
          default_polygon_ids: [],
        }),
      );
      const created = response.data;
      onChangeRows([
        ...machineryRows,
        {
          id: created.id,
          name: created.name,
          is_active: created.is_active,
          sort_order: machineryRows.length,
        },
      ]);
      toast.success(`Вид техники «${created.name}» добавлен`);
      setSearch('');
      void dispatch(fetchTkoMachineryVehicles());
    } catch {
      // apiFetch уже показал тост с причиной отказа
    } finally {
      setCreating(false);
    }
  }, [creating, dispatch, exactMatch, machineryRows, onChangeRows, query]);

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (exactMatch) {
        if (exactMatch.is_active && !selectedIdSet.has(exactMatch.id)) {
          handleAdd(exactMatch);
        }
        return;
      }
      if (filteredVehicles.length === 1) {
        handleAdd(filteredVehicles[0]!);
        return;
      }
      if (canCreate) {
        void handleCreate();
      }
    },
    [canCreate, exactMatch, filteredVehicles, handleAdd, handleCreate, selectedIdSet],
  );

  const handleToggleEdit = useCallback(
    (id: number) => {
      setEditingId((prev) => (prev === id ? null : id));
      if (editingId !== id) {
        setCatalogOpen(false);
        setSearch('');
        if (polygons.length === 0) {
          void dispatch(fetchPolygons());
        }
      }
    },
    [dispatch, editingId, polygons.length],
  );

  const handleSaveEdit = useCallback(
    async (vehicleId: number, payload: TkoMachineryVehicleWritePayload) => {
      setSavingEditId(vehicleId);
      try {
        const response = await dispatch(saveTkoMachineryVehicle(vehicleId, payload));
        const saved = response.data;
        toast.success('Вид техники обновлён');
        onChangeRows(
          machineryRows.map((row) =>
            row.id === saved.id
              ? { ...row, name: saved.name, is_active: saved.is_active }
              : row,
          ),
        );
        setEditingId(null);
        void dispatch(fetchTkoMachineryVehicles());
      } catch {
        // apiFetch уже показал тост с причиной отказа
      } finally {
        setSavingEditId(null);
      }
    },
    [dispatch, machineryRows, onChangeRows],
  );

  const subtitle = [polygonName, weekLabel].filter(Boolean).join(' · ');
  const isLoadingInitial = loading && allVehicles.length === 0;
  const canDrag = machineryRows.length > 1 && editingId === null;

  return (
    <Sheet isOpen={isOpen} placement="right" onOpenChange={onOpenChange}>
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className="h-full w-screen max-w-none lg:w-[520px]">
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-3 sm:px-5">
              <div className="flex w-full items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <div className="min-w-0 flex-1">
                  <Sheet.Heading className="m-0 text-left text-base leading-snug font-semibold">
                    Работа техники
                  </Sheet.Heading>
                  {subtitle ? (
                    <p className="text-muted mt-0.5 truncate text-xs" title={subtitle}>
                      {subtitle}
                    </p>
                  ) : null}
                </div>
              </div>
            </Sheet.Header>

            <Sheet.Body className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3 sm:px-5">
              <div className="flex min-h-0 flex-1 flex-col gap-3">
                <section
                  className={cn(
                    'flex min-h-0 flex-col gap-1.5',
                    editingId !== null && 'flex-1',
                  )}
                >
                  <div className="flex shrink-0 items-center justify-between gap-2">
                    <h3 className="text-foreground text-sm font-semibold">Состав недели</h3>
                    <span className="text-muted text-xs tabular-nums">
                      Выбрано: {machineryRows.length}
                    </span>
                  </div>
                  <p className="text-muted shrink-0 text-[11px] leading-snug">
                    Выбранные виды техники появляются строками в таблице недели после
                    «Терминал».
                  </p>

                  <DragDropProvider
                    plugins={(defaults) =>
                      defaults.map((plugin) =>
                        plugin === Feedback
                          ? Feedback.configure({
                            dropAnimation: { duration: 60 },
                            keyboardTransition: { duration: 60 },
                          })
                          : plugin,
                      )
                    }
                    sensors={(defaults) =>
                      defaults.map((sensor) =>
                        sensor === PointerSensor
                          ? PointerSensor.configure({
                            activationConstraints: (event) =>
                              event.pointerType === 'touch'
                                ? [
                                  new PointerActivationConstraints.Delay({
                                    value: 200,
                                    tolerance: 5,
                                  }),
                                ]
                                : [new PointerActivationConstraints.Distance({ value: 3 })],
                          })
                          : sensor,
                      )
                    }
                    onDragEnd={handleDragEnd}
                  >
                    <div
                      className={cn(
                        'border-border bg-surface flex min-h-0 flex-col overflow-y-auto rounded-xl border',
                        editingId !== null && 'flex-1',
                      )}
                    >
                      {machineryRows.length === 0 ? (
                        <p className="text-muted px-3 py-2.5 text-sm">
                          Техника на неделю не выбрана. Добавьте вид техники ниже.
                        </p>
                      ) : (
                        machineryRows.map((item, index) => {
                          const catalogVehicle = vehicleById.get(item.id) ?? null;
                          return (
                            <SortableMachineryRow
                              key={item.id}
                              canDrag={canDrag}
                              canEdit={Boolean(catalogVehicle)}
                              editingVehicle={
                                editingId === item.id ? catalogVehicle : null
                              }
                              index={index}
                              isEditing={editingId === item.id}
                              item={item}
                              polygons={polygons}
                              savingEdit={savingEditId === item.id}
                              onCancelEdit={() => setEditingId(null)}
                              onRemove={handleRemove}
                              onSaveEdit={handleSaveEdit}
                              onToggleEdit={handleToggleEdit}
                            />
                          );
                        })
                      )}
                    </div>
                  </DragDropProvider>
                </section>

                <section className="flex min-h-0 flex-col">
                  <div className="border-border bg-surface flex min-h-0 flex-col overflow-hidden rounded-xl border">
                    <button
                      aria-controls={catalogOpen ? 'machinery-add-panel' : undefined}
                      aria-expanded={catalogOpen}
                      aria-label={`${catalogOpen ? 'Свернуть' : 'Развернуть'} добавление вида техники`}
                      className="flex w-full shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-left"
                      type="button"
                      onClick={() => {
                        if (catalogOpen) {
                          setSearch('');
                        } else {
                          setEditingId(null);
                        }
                        setCatalogOpen((prev) => !prev);
                      }}
                    >
                      <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
                        Добавить вид техники
                      </span>
                      <span
                        className={cn(
                          'text-muted hover:bg-default/60 hover:text-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-md transition-colors',
                          catalogOpen && 'bg-default/60 text-accent',
                        )}
                      >
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            'size-3.5 transition-transform',
                            !catalogOpen && '-rotate-90',
                          )}
                        />
                      </span>
                    </button>

                    {catalogOpen ? (
                      <div
                        id="machinery-add-panel"
                        className="border-separator bg-default/20 flex min-h-0 flex-col gap-2 border-t px-2.5 py-2.5"
                      >
                        <Input
                          fullWidth
                          aria-label="Поиск или добавление вида техники"
                          className="shrink-0"
                          placeholder="Найти или добавить вид техники"
                          type="search"
                          value={search}
                          onChange={(event) => setSearch(event.target.value)}
                          onKeyDown={handleSearchKeyDown}
                        />

                        <div className="border-border bg-surface min-h-0 overflow-y-auto rounded-xl border">
                          {isLoadingInitial ? (
                            <div className="flex justify-center py-4">
                              <Spinner size="sm" />
                            </div>
                          ) : (
                            <>
                              {filteredVehicles.map((vehicle) => (
                                <button
                                  key={vehicle.id}
                                  aria-label={`Добавить «${vehicle.name}» в неделю`}
                                  className="border-separator hover:bg-default/40 flex w-full cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-left transition-colors last:border-b-0"
                                  type="button"
                                  onClick={() => handleAdd(vehicle)}
                                >
                                  <Plus className="text-muted size-3.5 shrink-0" />
                                  <span className="text-foreground min-w-0 flex-1 truncate text-sm">
                                    {vehicle.name}
                                  </span>
                                </button>
                              ))}

                              {canCreate ? (
                                <button
                                  aria-label={`Добавить «${query}» в справочник`}
                                  className="border-separator hover:bg-default/40 text-accent flex w-full cursor-pointer items-center gap-2 border-b px-3 py-1.5 text-left text-sm font-medium transition-colors last:border-b-0 disabled:cursor-wait disabled:opacity-60"
                                  disabled={creating}
                                  type="button"
                                  onClick={() => void handleCreate()}
                                >
                                  {creating ? (
                                    <Spinner color="current" size="sm" />
                                  ) : (
                                    <Plus className="size-3.5 shrink-0" />
                                  )}
                                  Добавить «{query}» в справочник
                                </button>
                              ) : null}

                              {!isLoadingInitial &&
                              filteredVehicles.length === 0 &&
                              !canCreate ? (
                                  <p className="text-muted px-3 py-2.5 text-sm">
                                    {query
                                      ? exactMatch
                                        ? selectedIdSet.has(exactMatch.id)
                                          ? 'Этот вид техники уже в составе недели.'
                                          : !exactMatch.is_active
                                            ? 'Этот вид техники неактивен и недоступен для добавления.'
                                            : 'Ничего не найдено.'
                                        : 'Ничего не найдено.'
                                      : allVehicles.length === 0
                                        ? 'Справочник пуст — введите название, чтобы создать вид техники.'
                                        : !hasAnyActiveInCatalog
                                          ? 'В справочнике нет активных видов техники.'
                                          : 'Все активные виды техники уже в составе недели.'}
                                  </p>
                                ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </section>
              </div>
            </Sheet.Body>

            <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-2 border-t px-4 py-3 sm:px-5">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-muted text-[11px] leading-snug">
                  Состав недели попадает в черновик, в базу — по кнопке «Сохранить». Изменения
                  вида техники сохраняются сразу по «ОК».
                </p>
                <Button
                  className="w-full sm:w-auto"
                  type="button"
                  variant="primary"
                  onPress={() => onOpenChange(false)}
                >
                  Готово
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
