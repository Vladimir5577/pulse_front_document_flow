'use client';

import { Xmark } from '@gravity-ui/icons';
import {
  Button,
  Checkbox,
  Input,
  Label,
  Spinner,
  Switch,
  TextField,
} from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { saveTkoMachineryVehicle } from '@/redux/tkoFill/tkoFillThunk';
import type { PolygonItem } from '@/types/features/polygons';
import type {
  TkoMachineryVehicleItem,
  TkoMachineryVehicleWritePayload,
} from '@/types/features/tkoFill';

type MachineryVehicleFormDialogProps = {
  isOpen: boolean;
  vehicle: TkoMachineryVehicleItem | null;
  polygons: PolygonItem[];
  onOpenChange: (open: boolean) => void;
  onSaved: (vehicle?: TkoMachineryVehicleItem) => void;
};

type FormState = {
  name: string;
  sortOrder: string;
  isActive: boolean;
  defaultPolygonIds: number[];
};

const EMPTY_FORM: FormState = {
  name: '',
  sortOrder: '0',
  isActive: true,
  defaultPolygonIds: [],
};

function parseSortOrder(raw: string): { valid: boolean; value: number } {
  const trimmed = raw.trim();
  if (trimmed === '') return { valid: true, value: 0 };
  if (!/^-?\d+$/.test(trimmed)) return { valid: false, value: 0 };
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < -2_147_483_648 || num > 2_147_483_647) {
    return { valid: false, value: 0 };
  }
  return { valid: true, value: num };
}

export function MachineryVehicleFormDialog({
  isOpen,
  vehicle,
  polygons,
  onOpenChange,
  onSaved,
}: MachineryVehicleFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { machineryVehicleSaving } = useAppSelector((state) => state.tkoFill);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [polygonSearch, setPolygonSearch] = useState('');
  const isEdit = vehicle !== null;

  useEffect(() => {
    if (!isOpen) return;
    setPolygonSearch('');
    setForm(
      vehicle
        ? {
          name: vehicle.name,
          sortOrder: String(vehicle.sort_order),
          isActive: vehicle.is_active,
          defaultPolygonIds: vehicle.default_polygon_ids ?? [],
        }
        : EMPTY_FORM,
    );
  }, [isOpen, vehicle]);

  const selectablePolygons = useMemo(() => {
    const selectedSet = new Set(form.defaultPolygonIds);
    return polygons
      .filter((p) => p.is_active || selectedSet.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }, [form.defaultPolygonIds, polygons]);

  const filteredPolygons = useMemo(() => {
    const query = polygonSearch.trim().toLowerCase();
    if (!query) return selectablePolygons;
    return selectablePolygons.filter((polygon) => polygon.name.toLowerCase().includes(query));
  }, [polygonSearch, selectablePolygons]);

  const selectedPolygonSet = useMemo(
    () => new Set(form.defaultPolygonIds),
    [form.defaultPolygonIds],
  );

  const togglePolygon = useCallback((polygonId: number, checked: boolean) => {
    setForm((prev) => {
      const exists = prev.defaultPolygonIds.includes(polygonId);
      if (checked && !exists) {
        return { ...prev, defaultPolygonIds: [...prev.defaultPolygonIds, polygonId] };
      }
      if (!checked && exists) {
        return {
          ...prev,
          defaultPolygonIds: prev.defaultPolygonIds.filter((id) => id !== polygonId),
        };
      }
      return prev;
    });
  }, []);

  const trimmedName = form.name.trim();
  const sortParsed = useMemo(() => parseSortOrder(form.sortOrder), [form.sortOrder]);
  const sortError = !sortParsed.valid ? 'Введите целое число' : null;

  const canSubmit = trimmedName.length > 0 && sortParsed.valid && !machineryVehicleSaving;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    const payload: TkoMachineryVehicleWritePayload = {
      name: trimmedName,
      sort_order: sortParsed.value,
      is_active: form.isActive,
      default_polygon_ids: form.defaultPolygonIds,
    };

    try {
      const saved = await dispatch(saveTkoMachineryVehicle(vehicle?.id ?? null, payload));
      toast.success(isEdit ? 'Вид техники обновлён' : 'Вид техники добавлен');
      onOpenChange(false);
      onSaved(saved.data);
    } catch {
      // apiFetch уже показал тост с причиной отказа
    }
  }, [
    canSubmit,
    dispatch,
    form.defaultPolygonIds,
    form.isActive,
    isEdit,
    onOpenChange,
    onSaved,
    sortParsed.value,
    trimmedName,
    vehicle,
  ]);

  return (
    <Sheet
      isDismissable={false}
      isOpen={isOpen}
      placement="right"
      onOpenChange={onOpenChange}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className="h-full w-screen max-w-none lg:w-[44vw] lg:max-w-[520px]">
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={machineryVehicleSaving}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {isEdit ? `Редактирование · ${vehicle.name}` : 'Новый вид техники'}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="app-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <form
                id={formId}
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSubmit();
                }}
              >
                <TextField className="w-full" isRequired>
                  <Label>Название</Label>
                  <Input
                    fullWidth
                    maxLength={255}
                    placeholder="Например, Бульдозер Б10М или Погрузчик ZL 50"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </TextField>

                <TextField className="w-full" isInvalid={Boolean(sortError)}>
                  <Label>Порядок сортировки</Label>
                  <Input
                    fullWidth
                    inputMode="numeric"
                    placeholder="0"
                    value={form.sortOrder}
                    onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  />
                  {sortError ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      {sortError}
                    </p>
                  ) : null}
                </TextField>

                <div className="border-border bg-default/20 flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-foreground text-sm font-medium">Активна</span>
                    <span className="text-muted text-xs">
                      Неактивные виды скрыты из добавления в новых неделях.
                    </span>
                  </div>
                  <Switch
                    aria-label="Активна"
                    isSelected={form.isActive}
                    onChange={(isSelected) =>
                      setForm((prev) => ({ ...prev, isActive: isSelected }))
                    }
                  >
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Content>
                  </Switch>
                </div>

                <div className="border-border bg-surface overflow-hidden rounded-xl border">
                  <div className="flex items-center gap-2 px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <Input
                        fullWidth
                        aria-label="Поиск полигона"
                        placeholder="Найти полигон"
                        type="search"
                        value={polygonSearch}
                        onChange={(event) => setPolygonSearch(event.target.value)}
                      />
                    </div>
                    {selectablePolygons.length > 0 ? (
                      <div className="flex shrink-0 items-center gap-2 px-1 text-[11px]">
                        <button
                          className="text-accent cursor-pointer hover:underline"
                          type="button"
                          onClick={() =>
                            setForm((prev) => {
                              const next = new Set(prev.defaultPolygonIds);
                              for (const polygon of filteredPolygons) {
                                if (polygon.is_active) next.add(polygon.id);
                              }
                              return { ...prev, defaultPolygonIds: [...next] };
                            })
                          }
                        >
                          Все
                        </button>
                        {form.defaultPolygonIds.length > 0 ? (
                          <button
                            className="text-muted hover:text-foreground cursor-pointer hover:underline"
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({ ...prev, defaultPolygonIds: [] }))
                            }
                          >
                            Сбросить
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {filteredPolygons.length === 0 ? (
                    <p className="text-muted border-separator border-t px-3 py-2 text-sm">
                      {polygonSearch.trim() ? 'Ничего не найдено.' : 'Нет доступных полигонов.'}
                    </p>
                  ) : (
                    <div className="border-separator border-t">
                      {filteredPolygons.map((polygon) => (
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
              </form>
            </Sheet.Body>

            <Sheet.Footer className="border-separator flex shrink-0 flex-col gap-3 border-t px-4 py-4 sm:px-6">
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={machineryVehicleSaving}
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={!canSubmit}
                  type="button"
                  variant="primary"
                  onPress={() => void handleSubmit()}
                >
                  {machineryVehicleSaving ? <Spinner color="current" size="sm" /> : null}
                  {isEdit ? 'Сохранить' : 'Добавить'}
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
