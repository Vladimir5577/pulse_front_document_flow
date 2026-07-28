'use client';

import { TriangleExclamation } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import Link from 'next/link';

import { inventoryDocumentNumberLabel } from '@/features/Inventory/inventoryApi';
import { formatDateHumanized } from '@/lib/utils';
import { selectInventoryImport } from '@/redux/inventory/inventoryImportSlice';
import { applyInventoryImportBatch } from '@/redux/inventory/inventoryImportThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryImportBatchStatusValue } from '@/types/features/inventory';

const BATCH_STATUS_CHIP_COLORS: Record<
  InventoryImportBatchStatusValue,
  'accent' | 'success' | 'warning' | 'danger'
> = {
  parsed: 'accent',
  partially_applied: 'warning',
  applied: 'success',
  failed: 'danger',
};

/**
 * Шапка разобранного батча: реквизиты загрузки, контрольная сумма и запуск apply.
 * Контрольная сумма `recognized + rejected = expected` считается только по строкам
 * типа `nomenclature` — служебные строки (заголовки, подразделения, итоги) в неё не входят.
 */
export function ImportBatchSummary() {
  const dispatch = useAppDispatch();
  const { batch, rows, pagination, statusFilter, submitting, appliedDocuments } =
    useAppSelector(selectInventoryImport);

  if (batch === null) {
    return null;
  }

  const { totals } = batch;
  const checksumOk = totals.recognized + totals.rejected === totals.expected;

  // Точное число готовых строк известно только когда они все загружены: либо фильтр «Готовы»
  // (тогда total_items — это и есть счётчик), либо выборка целиком уместилась в страницу.
  // Иначе кнопку не блокируем — сервер вернёт понятную ошибку, если применять нечего.
  const readyVisible = rows.filter((row) => row.status.value === 'ready').length;
  const allRowsLoaded = pagination === null || pagination.total_items <= rows.length;
  const knownReadyCount =
    statusFilter === 'ready'
      ? (pagination?.total_items ?? readyVisible)
      : allRowsLoaded
        ? readyVisible
        : null;
  const applyDisabled =
    submitting || totals.recognized === 0 || knownReadyCount === 0 || batch.status.value === 'failed';

  const handleApply = () => {
    void dispatch(applyInventoryImportBatch()).catch(() => {
      // Ошибка уже показана toast-ом (inventoryErrorMessage).
    });
  };

  return (
    <Widget className="w-full">
      <Widget.Header className="flex h-auto flex-col gap-4 py-3">
        <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate text-base font-semibold">{batch.filename ?? 'Выгрузка 1С'}</p>
            <p className="text-muted text-sm">
              {batch.format?.label ?? '—'}
              {batch.target_warehouse !== null ? ` · склад «${batch.target_warehouse.name}»` : ''}
            </p>
            <p className="text-muted text-xs">
              {batch.created_by !== null ? `Загрузил ${batch.created_by.fullName}` : ''}
              {batch.created_at !== null ? ` · ${formatDateHumanized(batch.created_at)}` : ''}
            </p>
          </div>
          <Chip color={BATCH_STATUS_CHIP_COLORS[batch.status.value]} size="sm" variant="soft">
            {batch.status.label}
          </Chip>
        </div>

        <div className="grid w-full grid-cols-3 gap-3">
          <div className="border-border rounded-xl border p-3">
            <p className="text-muted text-xs">Ожидалось</p>
            <p className="text-xl font-semibold tabular-nums">{totals.expected}</p>
          </div>
          <div className="border-border rounded-xl border p-3">
            <p className="text-muted text-xs">Распознано</p>
            <p className="text-success text-xl font-semibold tabular-nums">{totals.recognized}</p>
          </div>
          <div className="border-border rounded-xl border p-3">
            <p className="text-muted text-xs">Отклонено</p>
            <p className="text-danger text-xl font-semibold tabular-nums">{totals.rejected}</p>
          </div>
        </div>

        <p className="text-muted text-xs">
          Счётчики — только по позициям номенклатуры: заголовки сотрудников, подразделения
          и итоги файла в контрольную сумму не входят, поэтому строк в таблице может быть больше.
        </p>

        {!checksumOk ? (
          <p
            className="text-warning border-warning/30 bg-warning/10 flex items-start gap-2 rounded-xl border px-3 py-2 text-sm"
            role="alert"
          >
            <TriangleExclamation className="mt-0.5 size-4 shrink-0" />
            Контрольная сумма не сходится: распознано и отклонено в сумме не дают ожидаемое
            число позиций. Это признак сбоя разбора — проверьте файл и загрузите заново.
          </p>
        ) : null}
      </Widget.Header>

      <Widget.Footer className="flex h-auto flex-col gap-3 py-3">
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted text-xs sm:max-w-md">
            Применение создаст новый черновик ввода остатков из готовых строк. Ранее применённые
            строки в него не войдут.
          </p>
          <Button
            className="shrink-0"
            isDisabled={applyDisabled}
            variant="primary"
            onPress={handleApply}
          >
            {submitting ? <Spinner size="sm" color="accent" /> : null}
            Применить
          </Button>
        </div>

        {appliedDocuments.length > 0 ? (
          <div className="flex flex-col gap-1">
            <p className="text-muted text-xs font-semibold uppercase tracking-wide">
              Созданные черновики
            </p>
            <ul className="flex flex-col gap-1">
              {appliedDocuments.map((document) => (
                <li key={document.id} className="text-sm">
                  <Link
                    className="text-accent hover:underline"
                    href="/inventory-documents"
                  >
                    {document.type.label} {inventoryDocumentNumberLabel(document.number)}
                  </Link>
                  <span className="text-muted text-xs"> · {document.lines_count} строк</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Widget.Footer>
    </Widget>
  );
}
