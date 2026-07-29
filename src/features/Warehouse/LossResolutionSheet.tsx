'use client';

import { Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import {
  WAREHOUSE_RESOLUTION_CHOICES,
  WAREHOUSE_RESOLUTION_REQUIRES_REF,
} from '@/features/Warehouse/constants';
import { formatQtyActual } from '@/features/Warehouse/decimal';
import { useAppDispatch } from '@/redux/hooks';
import { fetchWarehouseLosses, patchWarehouseHolding } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseLossRow, WarehouseResolution } from '@/types/features/warehouse';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[34vw] lg:max-w-[34vw]';

/** Ключ «снять решение» в списке. Пустая строка — это уже значение для бэкенда. */
const CLEAR_KEY = '__clear__';

function holderOf(row: WarehouseLossRow): string {
  return row.holderPerson ?? row.holderDepartment ?? row.warehouse ?? '—';
}

/**
 * `resolution` приезжает строкой, а не узким объединением: неизвестный код
 * бэкенда лучше показать сырым, чем скрыть. Но в выпадающий список подставлять
 * его нельзя — иначе Select окажется в состоянии, которого нет среди вариантов,
 * и первое же сохранение затрёт незнакомое решение молча.
 */
function knownResolution(value: string | null): WarehouseResolution | null {
  return WAREHOUSE_RESOLUTION_CHOICES.some((choice) => choice.value === value)
    ? (value as WarehouseResolution)
    : null;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm break-words">{value}</span>
    </div>
  );
}

/**
 * Решение по расхождению: списать, объяснить или отложить.
 *
 * Зачем экран нужен: пересчёт находил недостачу, но закрыть её было нечем —
 * поля `resolution` и `resolutionRef` существовали в контракте и в типах,
 * а отправить их не мог ни один компонент. То есть «найти пропажу» работало,
 * а «списать пропажу» — нет, хотя владелец просил именно второе.
 *
 * Почему отдельная панель, а не выпадающий список в таблице: у списания есть
 * номер документа, и вводить его в ячейку рядом с семью другими колонками
 * неудобно. Заодно видно, ЧТО списываем — позицию, держателя и разницу.
 */
export function LossResolutionSheet({
  row,
  offset,
  onClose,
}: {
  row: WarehouseLossRow | null;
  offset: number;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();

  const [resolution, setResolution] = useState<WarehouseResolution | null>(null);
  const [resolutionRef, setResolutionRef] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Панель переиспользуется для разных строк, поэтому поля подтягиваются заново
  // на каждую: иначе номер акта от предыдущей позиции остался бы в форме
  // и уехал бы не в ту строку.
  useEffect(() => {
    setResolution(knownResolution(row?.resolution ?? null));
    setResolutionRef(row?.resolutionRef ?? '');
    setNote(row?.note ?? '');
    setError(null);
  }, [row]);

  const selectedKey = resolution ?? CLEAR_KEY;
  const hint = WAREHOUSE_RESOLUTION_CHOICES.find((c) => c.value === resolution)?.hint ?? null;

  const handleSubmit = () => {
    if (row === null) {
      return;
    }

    const trimmedRef = resolutionRef.trim();
    if (resolution === WAREHOUSE_RESOLUTION_REQUIRES_REF && trimmedRef === '') {
      // Списание без документа бухгалтерия не примет, а строка при этом уйдёт
      // из работы как закрытая. Если акта ещё нет — для этого есть «В разборе».
      setError('Укажите номер акта. Пока документа нет, поставьте «В разборе».');
      return;
    }
    setError(null);
    setSaving(true);

    // Пустая строка, а не null: см. комментарий у WarehouseHoldingPatch.resolution —
    // на null бэкенд не меняет поле вообще.
    void dispatch(
      patchWarehouseHolding(row.holdingId, {
        resolution: resolution ?? '',
        resolutionRef: trimmedRef,
        note: note.trim(),
      }),
    )
      .then(() => {
        // Строки потерь живут в своём срезе и правкой холдинга не обновляются:
        // warehouseHoldingPatched трогает только state.warehouse.holdings.
        // Без перезапроса решение не появилось бы в таблице до смены вкладки.
        void dispatch(fetchWarehouseLosses({ offset })).catch(() => {
          // Ошибка уже показана toast-ом в apiFetch.
        });
        onClose();
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Sheet
      isOpen={row !== null}
      placement="right"
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={onClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  Решение по расхождению
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {row === null ? null : (
                <div className="flex flex-col gap-6">
                  <section className="border-border grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2">
                    <Field label="Позиция" value={row.name} />
                    <Field label="Держатель" value={holderOf(row)} />
                    <Field label="Кабинет" value={row.room ?? '—'} />
                    <Field label="Инв. №" value={row.invNumber ?? '—'} />
                    <Field label="Расхождение" value={row.discrepancyKind} />
                    <Field
                      label="Ожидаем / факт"
                      value={`${row.qtyExpected} / ${formatQtyActual(row.qtyActual)}${
                        row.qtyDiff !== null ? ` (${row.qtyDiff})` : ''
                      }`}
                    />
                  </section>

                  <Select
                    aria-label="Решение"
                    className="w-full"
                    isDisabled={saving}
                    value={selectedKey}
                    onChange={(key: Key | null) => {
                      if (key === null) {
                        return;
                      }
                      const value = String(key);
                      setResolution(value === CLEAR_KEY ? null : (value as WarehouseResolution));
                      setError(null);
                    }}
                  >
                    <Label>Решение</Label>
                    <Select.Trigger>
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox>
                        <ListBox.Item id={CLEAR_KEY} textValue="Решения нет">
                          Решения нет
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                        {WAREHOUSE_RESOLUTION_CHOICES.map((choice) => (
                          <ListBox.Item
                            key={choice.value}
                            id={choice.value}
                            textValue={choice.label}
                          >
                            {choice.label}
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>

                  {hint !== null ? <p className="text-muted -mt-3 text-xs">{hint}</p> : null}

                  <TextField className="w-full" isDisabled={saving} name="resolution-ref">
                    <Label>Документ</Label>
                    <Input
                      placeholder="Например: акт списания № 14 от 29.07.2026"
                      value={resolutionRef}
                      variant="secondary"
                      onChange={(event) => {
                        setResolutionRef(event.target.value);
                        setError(null);
                      }}
                    />
                    <p className="text-muted mt-1 text-xs">
                      Чем закрыто расхождение. Для списания — обязательно.
                    </p>
                  </TextField>

                  <TextField className="w-full" isDisabled={saving} name="resolution-note">
                    <Label>Примечание</Label>
                    <TextArea
                      placeholder="Что произошло"
                      rows={3}
                      value={note}
                      variant="secondary"
                      onChange={(event) => setNote(event.target.value)}
                    />
                    <p className="text-muted mt-1 text-xs">
                      Видно в журнале потерь и в выгрузке.
                    </p>
                  </TextField>

                  {error !== null ? (
                    <p className="text-danger text-sm" role="alert">
                      {error}
                    </p>
                  ) : null}
                </div>
              )}
            </Sheet.Body>

            <Sheet.Footer className="border-separator shrink-0 border-t px-4 py-3 sm:px-6">
              <div className="flex w-full justify-end gap-2">
                <Button isDisabled={saving} variant="secondary" onPress={onClose}>
                  Отмена
                </Button>
                <Button isDisabled={saving || row === null} variant="primary" onPress={handleSubmit}>
                  {saving ? <Spinner size="sm" color="accent" /> : null}
                  Сохранить решение
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
