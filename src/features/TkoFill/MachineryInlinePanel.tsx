'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { ArrowDown, ArrowUp, ArrowUpRightFromSquare, ChevronDown, Grip, TrashBin } from '@gravity-ui/icons';
import { Button, Checkbox, Chip, Input, Spinner } from '@heroui/react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import type { TkoMachineryVehicleItem, TkoWeekMachineryRow } from '@/types/features/tkoFill';

const DEFAULT_MACHINERY_PANEL_ID = 'machinery-inline-panel';

type MachineryBlockHeaderProps = {
  colSpan: number;
  isExpanded: boolean;
  vehicleCount: number;
  panelId?: string;
  onToggle: () => void;
};

export function MachineryBlockHeader({
  colSpan,
  isExpanded,
  vehicleCount,
  panelId = DEFAULT_MACHINERY_PANEL_ID,
  onToggle,
}: MachineryBlockHeaderProps) {
  return (
    <tr className="border-separator bg-surface-secondary/60 border-b">
      <td className="p-0" colSpan={colSpan}>
        <button
          aria-controls={isExpanded ? panelId : undefined}
          aria-expanded={isExpanded}
          aria-label={`${isExpanded ? 'Свернуть' : 'Развернуть'} блок «Работа техники»`}
          className="hover:bg-default/20 flex w-full cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-left transition-colors"
          type="button"
          onClick={onToggle}
        >
          <span className="text-muted inline-flex size-4 shrink-0 items-center justify-center">
            <ChevronDown
              aria-hidden="true"
              className={cn('size-3.5 transition-transform', !isExpanded && '-rotate-90')}
            />
          </span>
          <span className="text-foreground text-[11px] font-semibold tracking-wider uppercase">
            Работа техники
          </span>
          <span className="text-muted text-[11px] font-normal">ч · ТС: {vehicleCount}</span>
        </button>
      </td>
    </tr>
  );
}

type MachineryCheckboxProps = {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
};

function MachineryCheckbox({ checked, label, onChange }: MachineryCheckboxProps) {
  return (
    <Checkbox aria-label={label} className="shrink-0" isSelected={checked} onChange={onChange}>
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
      </Checkbox.Content>
    </Checkbox>
  );
}

type SortableMachineryRowProps = {
  item: TkoWeekMachineryRow;
  index: number;
  canDrag: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  hasData: boolean;
  onRemove: (id: number) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
};

function SortableMachineryRow({
  item,
  index,
  canDrag,
  canMoveUp,
  canMoveDown,
  hasData,
  onRemove,
  onMoveUp,
  onMoveDown,
}: SortableMachineryRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: item.id,
    index,
    type: 'week-machinery',
    accept: 'week-machinery',
    group: 'week-machinery-list',
    disabled: !canDrag,
    transition: { duration: 150 },
  });

  return (
    <div
      ref={ref}
      className={cn(
        'border-separator bg-surface flex items-center gap-1.5 border-b px-2 py-1.5 transition-colors last:border-b-0',
        isDragging && 'bg-accent/10 opacity-60',
      )}
    >
      <button
        ref={handleRef}
        aria-label={`Переместить «${item.name}»`}
        className={cn(
          'text-muted inline-flex size-6 shrink-0 touch-none items-center justify-center rounded-md transition-colors',
          canDrag
            ? 'hover:bg-default/50 hover:text-foreground cursor-grab active:cursor-grabbing'
            : 'cursor-not-allowed opacity-35',
        )}
        disabled={!canDrag}
        title={canDrag ? 'Перетащите для изменения порядка' : undefined}
        type="button"
      >
        <Grip className="size-4" />
      </button>

      <MachineryCheckbox
        checked
        label={`Убрать «${item.name}» из недели`}
        onChange={() => onRemove(item.id)}
      />

      <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
        {item.name}
      </span>

      <div className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
        {!item.is_active ? (
          <Chip color="default" size="sm" variant="soft">
            <Chip.Label>Неактивна</Chip.Label>
          </Chip>
        ) : null}
        {hasData ? (
          <Chip color="warning" size="sm" variant="soft">
            <Chip.Label>есть данные</Chip.Label>
          </Chip>
        ) : (
          <Chip color="default" size="sm" variant="soft">
            <Chip.Label>Не заполнено</Chip.Label>
          </Chip>
        )}
        <ButtonIcon
          isDisabled={!canMoveUp}
          label={`Переместить «${item.name}» выше`}
          size="sm"
          tooltip="Выше"
          type="button"
          variant="ghost"
          onPress={onMoveUp}
        >
          <ArrowUp className="size-3.5" />
        </ButtonIcon>
        <ButtonIcon
          isDisabled={!canMoveDown}
          label={`Переместить «${item.name}» ниже`}
          size="sm"
          tooltip="Ниже"
          type="button"
          variant="ghost"
          onPress={onMoveDown}
        >
          <ArrowDown className="size-3.5" />
        </ButtonIcon>
        <ButtonIcon
          label={`Убрать «${item.name}» из недели`}
          size="sm"
          type="button"
          variant="ghost"
          onPress={() => onRemove(item.id)}
        >
          <TrashBin className="text-danger size-4" />
        </ButtonIcon>
      </div>
    </div>
  );
}

type MachineryInlinePanelProps = {
  colSpan: number;
  allVehicles: TkoMachineryVehicleItem[];
  loading: boolean;
  machineryRows: TkoWeekMachineryRow[];
  vehicleIdsWithData: ReadonlySet<number>;
  onChangeRows: (nextRows: TkoWeekMachineryRow[]) => void;
  onClose: () => void;
  onOpenCatalog?: () => void;
};

export function MachineryInlinePanel({
  colSpan,
  allVehicles,
  loading,
  machineryRows,
  vehicleIdsWithData,
  onChangeRows,
  onClose,
  onOpenCatalog,
}: MachineryInlinePanelProps) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const isSearchActive = query !== '';
  const selectedIdSet = useMemo(
    () => new Set(machineryRows.map((row) => row.id)),
    [machineryRows],
  );

  const matchesQuery = useCallback(
    (name: string) => !isSearchActive || name.toLowerCase().includes(query),
    [isSearchActive, query],
  );

  const selectedFiltered = useMemo(
    () => machineryRows.filter((row) => matchesQuery(row.name)),
    [machineryRows, matchesQuery],
  );

  const unselectedFiltered = useMemo(
    () =>
      allVehicles.filter((vehicle) => !selectedIdSet.has(vehicle.id) && matchesQuery(vehicle.name)),
    [allVehicles, matchesQuery, selectedIdSet],
  );

  const canReorder = machineryRows.length > 1 && !isSearchActive;

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled || !canReorder) return;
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
    [canReorder, machineryRows, onChangeRows],
  );

  const handleRemove = useCallback(
    (id: number) => {
      onChangeRows(machineryRows.filter((item) => item.id !== id));
    },
    [machineryRows, onChangeRows],
  );

  const handleMove = useCallback(
    (index: number, direction: -1 | 1) => {
      if (isSearchActive) return;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= machineryRows.length) return;
      const next = [...machineryRows];
      const [moved] = next.splice(index, 1);
      if (!moved) return;
      next.splice(targetIndex, 0, moved);
      onChangeRows(next);
    },
    [isSearchActive, machineryRows, onChangeRows],
  );

  const handleAdd = useCallback(
    (vehicle: TkoMachineryVehicleItem, checked: boolean) => {
      if (!checked) {
        onChangeRows(machineryRows.filter((item) => item.id !== vehicle.id));
        return;
      }
      if (machineryRows.some((item) => item.id === vehicle.id)) return;
      onChangeRows([
        ...machineryRows,
        {
          id: vehicle.id,
          name: vehicle.name,
          is_active: vehicle.is_active,
          sort_order: machineryRows.length,
        },
      ]);
    },
    [machineryRows, onChangeRows],
  );

  const showSearch = allVehicles.length > 5 || machineryRows.length > 5;
  const isLoadingInitial = loading && allVehicles.length === 0;
  const hasVisibleRows = selectedFiltered.length > 0 || unselectedFiltered.length > 0;

  return (
    <tr id={DEFAULT_MACHINERY_PANEL_ID} className="border-separator border-b last:border-b-0">
      <td className="p-0 align-top" colSpan={colSpan}>
        <div className="sticky left-0 w-[calc(100vw-3rem)] max-w-full">
          <div className="bg-surface border-separator flex max-h-[55vh] flex-col gap-2 border-b p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-foreground text-xs font-semibold">
                  Состав техники на неделю
                </div>
                <div className="text-muted mt-0.5 text-xs">
                  В неделе: {machineryRows.length}
                  {canReorder ? ' · перетаскивайте за ручку или двигайте стрелками' : ''}
                </div>
              </div>

              {onOpenCatalog ? (
                <Button
                  size="sm"
                  type="button"
                  variant="tertiary"
                  onPress={onOpenCatalog}
                >
                  <ArrowUpRightFromSquare className="size-3.5" />
                  Справочник техники
                </Button>
              ) : null}
            </div>

            {showSearch ? (
              <Input
                fullWidth
                aria-label="Поиск по видам техники"
                placeholder="Поиск по видам техники"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
              />
            ) : null}

            <div className="border-border min-h-0 flex-1 overflow-y-auto rounded-lg border">
              {selectedFiltered.length > 0 ? (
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
                              ? [new PointerActivationConstraints.Delay({ value: 200, tolerance: 5 })]
                              : [new PointerActivationConstraints.Distance({ value: 3 })],
                        })
                        : sensor,
                    )
                  }
                  onDragEnd={handleDragEnd}
                >
                  <div
                    className={cn(
                      'border-separator',
                      unselectedFiltered.length > 0 && 'border-b',
                    )}
                  >
                    {selectedFiltered.map((item) => {
                      const fullIndex = machineryRows.findIndex((row) => row.id === item.id);
                      return (
                        <SortableMachineryRow
                          key={item.id}
                          canDrag={canReorder}
                          canMoveDown={canReorder && fullIndex < machineryRows.length - 1}
                          canMoveUp={canReorder && fullIndex > 0}
                          hasData={vehicleIdsWithData.has(item.id)}
                          index={fullIndex}
                          item={item}
                          onMoveDown={() => handleMove(fullIndex, 1)}
                          onMoveUp={() => handleMove(fullIndex, -1)}
                          onRemove={handleRemove}
                        />
                      );
                    })}
                  </div>
                </DragDropProvider>
              ) : null}

              {!isLoadingInitial &&
              !isSearchActive &&
              machineryRows.length === 0 &&
              unselectedFiltered.length > 0 ? (
                  <p className="text-muted border-separator border-b px-2.5 py-1.5 text-xs">
                  Виды техники не выбраны. Отметьте нужные в списке ниже.
                  </p>
                ) : null}

              {unselectedFiltered.map((vehicle) => (
                <div
                  key={vehicle.id}
                  className="border-separator flex items-center gap-1.5 border-b px-2 py-1.5 last:border-b-0"
                >
                  <span aria-hidden="true" className="inline-flex size-6 shrink-0" />
                  <MachineryCheckbox
                    checked={false}
                    label={`Добавить «${vehicle.name}» в неделю`}
                    onChange={(checked) => handleAdd(vehicle, checked)}
                  />
                  <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
                    {vehicle.name}
                  </span>
                  {!vehicle.is_active ? (
                    <Chip color="default" size="sm" variant="soft">
                      <Chip.Label>Неактивна</Chip.Label>
                    </Chip>
                  ) : null}
                </div>
              ))}

              {isLoadingInitial ? (
                <div className="flex justify-center py-5">
                  <Spinner size="sm" />
                </div>
              ) : null}

              {!isLoadingInitial && !hasVisibleRows ? (
                <div className="text-muted px-3 py-4 text-center text-sm">
                  <p>
                    {isSearchActive
                      ? 'По запросу ничего не найдено.'
                      : allVehicles.length === 0
                        ? 'В справочнике нет видов техники.'
                        : 'Все виды техники уже добавлены в таблицу.'}
                  </p>
                  {!isSearchActive && allVehicles.length === 0 && onOpenCatalog ? (
                    <Button
                      className="mt-2"
                      size="sm"
                      type="button"
                      variant="secondary"
                      onPress={onOpenCatalog}
                    >
                      Открыть справочник техники
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="border-separator flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              <p className="text-muted text-[11px] leading-snug">
                Изменения сразу попадают в черновик; сохранение — по кнопке «Сохранить».
              </p>
              <Button size="sm" type="button" variant="primary" onPress={onClose}>
                Готово
              </Button>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}
