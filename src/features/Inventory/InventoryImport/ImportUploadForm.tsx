'use client';

import { FileArrowUp } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';
import { useEffect, useState, type ChangeEvent } from 'react';

import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { formatFileSize } from '@/lib/utils';
import { selectInventoryImport } from '@/redux/inventory/inventoryImportSlice';
import { uploadInventoryImport } from '@/redux/inventory/inventoryImportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryCategory,
  InventoryImportFormatValue,
  InventoryWarehouse,
} from '@/types/features/inventory';

/** Лимит файла выгрузки по контракту: xlsx до 20 МБ. */
const MAX_IMPORT_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['xlsx', 'xls']);
const DICTIONARIES_PAGE_SIZE = 100;

const FORMAT_LABELS: Record<InventoryImportFormatValue, string> = {
  stock_sheet: 'Оборотно-сальдовая ведомость',
  employee_sheet: 'Материалы на сотрудниках',
};

/**
 * Смысл `warehouse_id` зависит от формата — объясняем это прямо под селектом,
 * иначе оператор легко выберет «не тот» склад.
 */
const WAREHOUSE_HINTS: Record<InventoryImportFormatValue, string> = {
  stock_sheet: 'Склад-приёмник: на него будут оприходованы распознанные позиции.',
  employee_sheet:
    'Склад-контур МОЛа: остаток на сотруднике без контура запрещён, поэтому контур обязателен.',
};

/** Справочники для формы — одноразовая подгрузка, вне редакса (как useStockFilterOptions). */
function useImportFormOptions() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [warehouses, setWarehouses] = useState<InventoryWarehouse[]>([]);

  useEffect(() => {
    let cancelled = false;

    const load = <T,>(path: string, key: string): Promise<T[]> =>
      apiFetch<Record<string, unknown>>(
        inventoryUrl(path, new URLSearchParams({ page: '1', page_size: String(DICTIONARIES_PAGE_SIZE) })),
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      ).then((response) => {
        const items = response[key];
        return Array.isArray(items) ? (items as T[]) : [];
      });

    load<InventoryWarehouse>('/warehouses', 'warehouses')
      .then((items) => {
        if (!cancelled) setWarehouses(items);
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; селект просто останется пустым.
      });
    load<InventoryCategory>('/categories', 'categories')
      .then((items) => {
        if (!cancelled) setCategories(items);
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; селект просто останется пустым.
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return { categories, warehouses };
}

/** Форма запуска импорта: файл выгрузки + формат + склад + необязательная категория автосоздания. */
export function ImportUploadForm() {
  const dispatch = useAppDispatch();
  const { submitting } = useAppSelector(selectInventoryImport);
  const { categories, warehouses } = useImportFormOptions();

  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<InventoryImportFormatValue>('stock_sheet');
  const [warehouseId, setWarehouseId] = useState('');
  const [autoCategoryId, setAutoCategoryId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    if (picked === null) {
      setFile(null);
      return;
    }

    // Ранний отлов понятных ошибок, чтобы не гонять заведомо битый файл на сервер.
    const extension = picked.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      setFile(null);
      setFormError('Подходят только файлы Excel (.xlsx, .xls).');
      return;
    }
    if (picked.size > MAX_IMPORT_FILE_SIZE_BYTES) {
      setFile(null);
      setFormError(`Файл «${picked.name}» больше 20 МБ (${formatFileSize(picked.size)}).`);
      return;
    }

    setFormError(null);
    setFile(picked);
  };

  const handleSubmit = () => {
    if (file === null) {
      setFormError('Выберите файл выгрузки.');
      return;
    }
    if (warehouseId === '') {
      setFormError('Выберите склад.');
      return;
    }
    setFormError(null);

    void dispatch(
      uploadInventoryImport({
        file,
        format,
        warehouse_id: Number(warehouseId),
        auto_category_id: autoCategoryId !== '' ? Number(autoCategoryId) : null,
      }),
    ).catch(() => {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем как есть.
    });
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label>Файл выгрузки</Label>
        <label
          className={`border-border hover:bg-default/20 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 ${
            submitting ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          <FileArrowUp className="text-muted size-5 shrink-0" />
          <span className="min-w-0 truncate text-sm">
            {file !== null ? (
              <>
                {file.name}
                <span className="text-muted text-xs"> ({formatFileSize(file.size)})</span>
              </>
            ) : (
              <span className="text-muted">Выберите файл .xlsx…</span>
            )}
          </span>
          <input
            aria-label="Файл выгрузки"
            accept=".xlsx,.xls"
            className="hidden"
            disabled={submitting}
            type="file"
            onChange={handleFileChange}
          />
        </label>
        <p className="text-muted text-xs">Excel (.xlsx, .xls), до 20 МБ.</p>
      </div>

      <Select
        aria-label="Формат выгрузки"
        className="w-full"
        isDisabled={submitting}
        value={format}
        onChange={(key: Key | null) => {
          if (key !== null) {
            setFormat(String(key) as InventoryImportFormatValue);
          }
        }}
      >
        <Label>Формат выгрузки</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {(Object.keys(FORMAT_LABELS) as InventoryImportFormatValue[]).map((value) => (
              <ListBox.Item key={value} id={value} textValue={FORMAT_LABELS[value]}>
                {FORMAT_LABELS[value]}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <div className="flex flex-col gap-1.5">
        <Select
          aria-label="Склад"
          className="w-full"
          isDisabled={submitting}
          placeholder="Выберите склад"
          value={warehouseId || null}
          onChange={(key: Key | null) => setWarehouseId(key === null ? '' : String(key))}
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
        <p className="text-muted text-xs">{WAREHOUSE_HINTS[format]}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Select
          aria-label="Категория автосоздания"
          className="w-full"
          isDisabled={submitting}
          placeholder="— Не создавать —"
          value={autoCategoryId || null}
          onChange={(key: Key | null) => setAutoCategoryId(key === null ? '' : String(key))}
        >
          <Label>Категория автосоздания (необязательно)</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="" textValue="— Не создавать —">
                — Не создавать —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {categories.map((category) => (
                <ListBox.Item
                  key={category.id}
                  id={String(category.id)}
                  textValue={category.name}
                >
                  {category.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
        <p className="text-muted text-xs">
          Если категория выбрана, неизвестная номенклатура будет создана в ней автоматически.
          Без неё неизвестные позиции уйдут в статус «Не сопоставлены».
        </p>
      </div>

      {formError !== null ? (
        <p className="text-danger text-sm" role="alert">
          {formError}
        </p>
      ) : null}

      <div>
        <Button
          className="w-full sm:w-auto"
          isDisabled={submitting}
          variant="primary"
          onPress={handleSubmit}
        >
          {submitting ? <Spinner size="sm" color="accent" /> : null}
          Загрузить и разобрать
        </Button>
      </div>
    </div>
  );
}
