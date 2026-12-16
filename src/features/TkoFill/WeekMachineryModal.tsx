'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { Grip, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Modal, Spinner } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import type { TkoMachineryVehicleItem, TkoWeekMachineryRow } from '@/types/features/tkoFill';

type WeekMachineryModalProps = {
  isOpen: boolean;
  loading: boolean;
  allVehicles: TkoMachineryVehicleItem[];
  selectedRows: TkoWeekMachineryRow[];
  vehicleIdsWithData: ReadonlySet<number>;
  subtitle?: string;
  polygonName?: string;
  onClose: () => void;
  onApply: (nextRows: TkoWeekMachineryRow[]) => void;
  onSaveAsPolygonDefault?: (nextRows: TkoWeekMachineryRow[]) => Promise<void>;
};

type SortableSelectedRowProps = {
  item: TkoWeekMachineryRow;
  index: number;
  canDrag: boolean;
  hasData: boolean;
  onRemove: (id: number) => void;
};

function SortableSelectedRow({
  item,
  index,
  canDrag,
  hasData,
  onRemove,
}: SortableSelectedRowProps) {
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
        'border-border bg-surface flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors',
        isDragging && 'bg-accent/10 opacity-60',
      )}
    >
      <button
        ref={handleRef}
        aria-label={`Переместить «${item.name}»`}
        className={cn(
          'text-muted inline-flex size-7 shrink-0 touch-none items-center justify-center rounded-md transition-colors',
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

      <span className="text-foreground min-w-0 flex-1 truncate text-sm font-medium">
        {item.name}
      </span>

      <div className="flex shrink-0 items-center gap-1.5">
        {!item.is_active ? (
          <Chip color="default" size="sm" variant="soft">
            <Chip.Label>Неактивна</Chip.Label>
          </Chip>
        ) : null}
        {hasData ? (
          <Chip color="warning" size="sm" variant="soft">
            <Chip.Label>есть данные</Chip.Label>
          </Chip>
        ) : null}
        <ButtonIcon
          label={`Убрать «${item.name}» из недели`}
          size="sm"
          variant="ghost"
          onPress={() => onRemove(item.id)}
        >
          <TrashBin className="text-danger size-4" />
        </ButtonIcon>
      </div>
    </div>
  );
}

export function WeekMachineryModal({
  isOpen,
  loading,
  allVehicles,
  selectedRows,
  vehicleIdsWithData,
  subtitle,
  polygonName,
  onClose,
  onApply,
  onSaveAsPolygonDefault,
}: WeekMachineryModalProps) {
  const [selected, setSelected] = useState<TkoWeekMachineryRow[]>([]);
  const [savingDefault, setSavingDefault] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(selectedRows);
  }, [isOpen, selectedRows]);

  const selectedIdSet = useMemo(() => new Set(selected.map((v) => v.id)), [selected]);

  const availableToAdd = useMemo(
    () => allVehicles.filter((v) => v.is_active && !selectedIdSet.has(v.id)),
    [allVehicles, selectedIdSet],
  );

  const hasAnyActiveInCatalog = useMemo(
    () => allVehicles.some((v) => v.is_active),
    [allVehicles],
  );

  const canDrag = selected.length > 1;

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled || !canDrag) return;
      const { source } = event.operation;
      if (!source || !isSortable(source)) return;

      const vehicleId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = selected.findIndex((item) => item.id === vehicleId);

      if (
        Number.isNaN(vehicleId) ||
        oldIndex === -1 ||
        newIndex < 0 ||
        newIndex >= selected.length ||
        oldIndex === newIndex
      ) {
        return;
      }

      const next = [...selected];
      const [moved] = next.splice(oldIndex, 1);
      if (!moved) return;
      next.splice(newIndex, 0, moved);
      setSelected(next);
    },
    [canDrag, selected],
  );

  const handleRemove = useCallback((id: number) => {
    setSelected((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAdd = useCallback((vehicle: TkoMachineryVehicleItem) => {
    setSelected((prev) => {
      if (prev.some((item) => item.id === vehicle.id)) return prev;
      return [
        ...prev,
        {
          id: vehicle.id,
          name: vehicle.name,
          is_active: vehicle.is_active,
          sort_order: prev.length,
        },
      ];
    });
  }, []);

  const handleApply = useCallback(() => {
    onApply(selected);
    onClose();
  }, [onApply, onClose, selected]);

  const handleSaveDefault = useCallback(async () => {
    if (!onSaveAsPolygonDefault || savingDefault) return;
    setSavingDefault(true);
    try {
      await onSaveAsPolygonDefault(selected);
      onApply(selected);
      onClose();
    } catch {
      // apiFetch уже показал тост
    } finally {
      setSavingDefault(false);
    }
  }, [onApply, onClose, onSaveAsPolygonDefault, savingDefault, selected]);

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open && !savingDefault) onClose();
      }}
    >
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              Виды техники{subtitle ? ` · ${subtitle}` : ''}
            </Modal.Heading>
          </Modal.Header>

          <Modal.Body className="max-h-[70vh] space-y-4 overflow-y-auto">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-foreground text-xs font-semibold tracking-wide uppercase">
                  В таблице за эту неделю ({selected.length})
                </span>
                {selected.length > 1 ? (
                  <span className="text-muted text-xs">
                    Перетаскивайте за ручку для сортировки
                  </span>
                ) : null}
              </div>

              {selected.length === 0 ? (
                <div className="border-border text-muted rounded-lg border border-dashed px-3 py-4 text-center text-sm">
                  Виды техники не выбраны. Добавьте нужные из списка ниже.
                </div>
              ) : (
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
                  <div className="space-y-1.5">
                    {selected.map((item, idx) => (
                      <SortableSelectedRow
                        key={item.id}
                        canDrag={canDrag}
                        hasData={vehicleIdsWithData.has(item.id)}
                        index={idx}
                        item={item}
                        onRemove={handleRemove}
                      />
                    ))}
                  </div>
                </DragDropProvider>
              )}
            </div>

            <div className="border-separator space-y-2 border-t pt-3">
              <span className="text-foreground block text-xs font-semibold tracking-wide uppercase">
                Добавить из справочника
              </span>

              {loading && allVehicles.length === 0 ? (
                <div className="flex justify-center py-4">
                  <Spinner size="sm" />
                </div>
              ) : availableToAdd.length === 0 ? (
                <p className="text-muted text-sm">
                  {hasAnyActiveInCatalog
                    ? 'Все активные виды техники уже добавлены в таблицу.'
                    : 'В справочнике нет активных видов техники. Добавьте их на вкладке «Виды техники».'}
                </p>
              ) : (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {availableToAdd.map((vehicle) => (
                    <button
                      key={vehicle.id}
                      className="border-border bg-default/20 hover:bg-default/50 text-foreground flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                      type="button"
                      onClick={() => handleAdd(vehicle)}
                    >
                      <span className="min-w-0 truncate">{vehicle.name}</span>
                      <Plus className="text-accent size-4 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="text-muted text-xs">
              Изменения состава и порядка применятся к таблице; в базу данных за эту неделю они сохранятся после нажатия «Сохранить».
            </p>
          </Modal.Body>

          <Modal.Footer className="flex flex-wrap items-center justify-between gap-2">
            {onSaveAsPolygonDefault ? (
              <Button
                isDisabled={savingDefault}
                isPending={savingDefault}
                size="sm"
                type="button"
                variant="secondary"
                onPress={() => void handleSaveDefault()}
              >
                По умолчанию{polygonName ? ` для «${polygonName}»` : ' для полигона'}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <Button isDisabled={savingDefault} type="button" variant="tertiary" onPress={onClose}>
                Отмена
              </Button>
              <Button isDisabled={savingDefault} type="button" variant="primary" onPress={handleApply}>
                Применить
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
