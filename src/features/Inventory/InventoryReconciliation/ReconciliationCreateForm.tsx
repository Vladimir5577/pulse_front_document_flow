'use client';

import { FileArrowUp, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { selectInventoryReconciliation } from '@/redux/inventory/inventoryReconciliationSlice';
import { createInventoryReconciliation } from '@/redux/inventory/inventoryReconciliationThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryWarehouse } from '@/types/features/inventory';

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const WAREHOUSES_PAGE_SIZE = 100;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Склады для выбора — одноразовая подгрузка, вне редакса (как в `InventoryStock`). */
function useWarehouseOptions() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [warehouses, setWarehouses] = useState<InventoryWarehouse[]>([]);

  useEffect(() => {
    let cancelled = false;

    apiFetch<Record<string, unknown>>(
      inventoryUrl(
        '/warehouses',
        new URLSearchParams({ page: '1', page_size: String(WAREHOUSES_PAGE_SIZE) }),
      ),
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    )
      .then((response) => {
        if (cancelled) return;
        const items = response.warehouses;
        setWarehouses(Array.isArray(items) ? (items as InventoryWarehouse[]) : []);
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; список просто останется пустым.
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return warehouses;
}

export type ReconciliationCreateFormProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Вызывается после успешного запуска (id — чтобы сразу открыть сверку). */
  onCreated: (reconciliationId: number) => void;
};

/**
 * Запуск сверки с 1С: файл ОСВ + дата, на которую считается системный остаток, + склад.
 * Уходит multipart/form-data на `POST /reconciliations`.
 */
export function ReconciliationCreateForm({
  isOpen,
  onOpenChange,
  onCreated,
}: ReconciliationCreateFormProps) {
  const dispatch = useAppDispatch();
  const submitting = useAppSelector((state) => selectInventoryReconciliation(state).submitting);
  const warehouses = useWarehouseOptions();

  const [file, setFile] = useState<File | null>(null);
  const [asOfDate, setAsOfDate] = useState(todayIsoDate);
  const [warehouseId, setWarehouseId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = useCallback(() => {
    setFile(null);
    setAsOfDate(todayIsoDate());
    setWarehouseId('');
    setFormError(null);
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  const handleSubmit = async () => {
    if (!file) {
      setFormError('Выберите файл оборотно-сальдовой ведомости (xlsx).');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFormError('Файл больше 20 МБ. Выгрузите ведомость за меньший период или сожмите файл.');
      return;
    }
    if (asOfDate === '') {
      setFormError('Укажите дату, на которую сверяются остатки.');
      return;
    }
    if (warehouseId === '') {
      setFormError('Выберите склад.');
      return;
    }
    setFormError(null);

    try {
      const reconciliation = await dispatch(
        createInventoryReconciliation({
          file,
          as_of_date: asOfDate,
          warehouse_id: Number(warehouseId),
        }),
      );
      onOpenChange(false);
      onCreated(reconciliation.id);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем открытой.
    }
  };

  const handleWarehouseChange = (key: Key | null) => {
    setWarehouseId(key == null ? '' : String(key));
  };

  return (
    <Sheet
      isDismissable={!submitting}
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!submitting) {
          onOpenChange(open);
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className="h-full w-screen max-w-none lg:w-[40vw] lg:max-w-[40vw]">
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={submitting}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  Новая сверка с 1С
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <div className="flex w-full flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="reconciliation-file">Файл ОСВ из 1С (xlsx, до 20 МБ)</Label>
                  <label
                    className="border-border hover:bg-default/20 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed px-3 py-3"
                    htmlFor="reconciliation-file"
                  >
                    <FileArrowUp className="text-muted size-5 shrink-0" />
                    <span className="text-muted truncate text-sm">
                      {file ? file.name : 'Выберите файл оборотно-сальдовой ведомости…'}
                    </span>
                  </label>
                  <input
                    aria-label="Файл ОСВ из 1С"
                    accept=".xlsx,.xls"
                    className="hidden"
                    disabled={submitting}
                    id="reconciliation-file"
                    type="file"
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  />
                </div>

                <TextField className="w-full" name="as-of-date">
                  <Label>Дата сверки</Label>
                  <Input
                    aria-label="Дата сверки"
                    disabled={submitting}
                    type="date"
                    value={asOfDate}
                    variant="secondary"
                    onChange={(event) => setAsOfDate(event.target.value)}
                  />
                  <p className="text-muted text-xs">Системный остаток считается на эту дату.</p>
                </TextField>

                <Select
                  aria-label="Склад"
                  className="w-full"
                  isDisabled={submitting}
                  placeholder="Выберите склад"
                  value={warehouseId || null}
                  onChange={handleWarehouseChange}
                >
                  <Label>Склад</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {warehouses.map((warehouse) => (
                        <ListBox.Item
                          key={warehouse.id}
                          id={String(warehouse.id)}
                          textValue={warehouse.name}
                        >
                          {warehouse.name}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                {formError ? (
                  <p className="text-danger text-sm" role="alert">
                    {formError}
                  </p>
                ) : null}
              </div>
            </Sheet.Body>

            <Sheet.Footer className="flex shrink-0 flex-col gap-3 border-t border-separator px-4 py-4 sm:px-6">
              <p className="text-muted text-left text-xs">
                Расходники, выданные сотрудникам, система пометит как объяснённые автоматически:
                у нас выдача — сразу расход, в 1С списание идёт по акту.
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting}
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting}
                  type="button"
                  variant="primary"
                  onPress={() => void handleSubmit()}
                >
                  {submitting ? <Spinner size="sm" color="accent" /> : null}
                  Запустить сверку
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
