'use client';

import { FileArrowUp, TriangleExclamation } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';
import { useState, type ChangeEvent } from 'react';

import { WAREHOUSE_IMPORT_FORMAT_CHOICES } from '@/features/Warehouse/constants';
import { formatFileSize } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { uploadWarehouseImport } from '@/redux/warehouse/warehouseImportThunk';
import { fetchWarehouseHoldings, fetchWarehouseRooms } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseImportFormat, WarehouseImportReport } from '@/types/features/warehouse';

const REPORT_COUNTERS: readonly {
  key: keyof Pick<
    WarehouseImportReport,
    'rowsParsed' | 'itemsCreated' | 'holdingsCreated' | 'holdingsUpdated'
  >;
  label: string;
}[] = [
  { key: 'rowsParsed', label: 'Строк разобрано' },
  { key: 'itemsCreated', label: 'Позиций создано' },
  { key: 'holdingsCreated', label: 'Строк создано' },
  { key: 'holdingsUpdated', label: 'Строк обновлено' },
];

/** Блок «Импорт»: файл + формат, а после разбора — отчёт с предупреждениями. */
export function WarehouseImportForm() {
  const dispatch = useAppDispatch();
  const { report, submitting } = useAppSelector((state) => state.warehouseImport);

  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<WarehouseImportFormat>('mc04');
  const [formError, setFormError] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    setFile(event.target.files?.[0] ?? null);
  };

  const handleSubmit = () => {
    if (file === null) {
      setFormError('Выберите файл выгрузки.');
      return;
    }
    setFormError(null);

    void dispatch(uploadWarehouseImport({ file, format }))
      .then(() => {
        // Импорт заводит позиции и кабинеты — перечитываем оба списка,
        // иначе оператор увидит старый экран и решит, что файл не загрузился.
        void dispatch(fetchWarehouseHoldings({ offset: 0 })).catch(() => {
          // Ошибка уже показана toast-ом в apiFetch.
        });
        void dispatch(fetchWarehouseRooms()).catch(() => {
          // Ошибка уже показана toast-ом в apiFetch.
        });
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      });
  };

  return (
    <div className="flex w-full max-w-3xl flex-col gap-4">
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
              <span className="text-muted">Выберите файл…</span>
            )}
          </span>
          <input
            aria-label="Файл выгрузки"
            className="hidden"
            disabled={submitting}
            type="file"
            onChange={handleFileChange}
          />
        </label>
      </div>

      <Select
        aria-label="Формат файла"
        className="w-full sm:max-w-sm"
        isDisabled={submitting}
        value={format}
        onChange={(key: Key | null) => {
          if (key !== null) {
            setFormat(String(key) as WarehouseImportFormat);
          }
        }}
      >
        <Label>Формат файла</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {WAREHOUSE_IMPORT_FORMAT_CHOICES.map((choice) => (
              <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                {choice.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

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

      {report !== null ? (
        <section className="border-border flex flex-col gap-3 rounded-xl border p-4">
          <h2 className="text-foreground text-sm font-semibold">
            Отчёт разбора: {report.file} ({report.format})
          </h2>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {REPORT_COUNTERS.map((counter) => (
              <div key={counter.key} className="flex flex-col gap-0.5">
                <dt className="text-muted text-xs">{counter.label}</dt>
                <dd className="text-foreground text-lg font-semibold tabular-nums">
                  {report[counter.key]}
                </dd>
              </div>
            ))}
          </dl>

          {report.warnings.length > 0 ? (
            <div className="flex flex-col gap-1">
              <p className="text-warning flex items-center gap-1.5 text-sm font-medium">
                <TriangleExclamation className="size-4" />
                Предупреждения ({report.warnings.length})
              </p>
              <ul className="text-muted list-disc pl-5 text-sm">
                {report.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted text-sm">Предупреждений нет.</p>
          )}

          {report.skippedNumbers.length > 0 ? (
            <p className="text-muted text-sm">
              Пропущенные номера: <span className="font-mono">{report.skippedNumbers.join(', ')}</span>
            </p>
          ) : null}
          {report.namelessNumbers.length > 0 ? (
            <p className="text-muted text-sm">
              Номера без названия:{' '}
              <span className="font-mono">{report.namelessNumbers.join(', ')}</span>
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
