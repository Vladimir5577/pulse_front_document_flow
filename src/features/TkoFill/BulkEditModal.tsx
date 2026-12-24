'use client';

import { Button, Modal } from '@heroui/react';
import {
  type ClipboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import type { TkoFillDay } from '@/types/features/tkoFill';

import { BulkEditRecordCard } from './BulkEditRecordCard';
import {
  type BulkEditFieldChange,
  type BulkEditRowDescriptor,
  isBulkValueValid,
} from './tkoFillRows';
import { parseClipboardGrid, pluralize } from './utils';

type BulkEditModalProps = {
  rows: BulkEditRowDescriptor[];
  days: TkoFillDay[];
  hasExistingDraftChanges: boolean;
  onApply: (changes: BulkEditFieldChange[]) => void;
  onClose: () => void;
};

type EditsMap = Record<string, Record<string, string>>;

type RowStat = {
  changes: number;
  errors: number;
};

type PendingFocus = {
  rowKey: string;
  date: string;
};

function buildBaseline(rows: BulkEditRowDescriptor[], days: TkoFillDay[]): EditsMap {
  const result: EditsMap = {};
  for (const row of rows) {
    const rowValues: Record<string, string> = {};
    for (const day of days) {
      rowValues[day.date] = row.values[day.date] ?? '';
    }
    result[row.key] = rowValues;
  }
  return result;
}

export function BulkEditModal({
  rows,
  days,
  hasExistingDraftChanges,
  onApply,
  onClose,
}: BulkEditModalProps) {
  const confirm = useConfirm();
  const baseId = useId();
  const [baseline] = useState<EditsMap>(() => buildBaseline(rows, days));
  const [edits, setEdits] = useState<EditsMap>({});
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const firstWithError = rows.find((row) =>
      days.some((day) => !isBulkValueValid(row.inputKind, row.values[day.date] ?? '')),
    );
    const defaultKey = firstWithError?.key ?? rows[0]?.key;
    return defaultKey ? new Set([defaultKey]) : new Set();
  });
  const [pendingFocus, setPendingFocus] = useState<PendingFocus | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => headingRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const derived = useMemo(() => {
    const stats: Record<string, RowStat> = {};
    const valuesByRow: Record<string, Record<string, string>> = {};
    let totalChanges = 0;
    let changedRows = 0;
    let totalErrors = 0;
    let firstError: PendingFocus | null = null;

    for (const row of rows) {
      const rowValues: Record<string, string> = {};
      let changes = 0;
      let errors = 0;

      for (const day of days) {
        const value = edits[row.key]?.[day.date] ?? baseline[row.key]?.[day.date] ?? '';
        const base = baseline[row.key]?.[day.date] ?? '';
        rowValues[day.date] = value;

        if (value !== base) {
          changes++;
        }
        if (!isBulkValueValid(row.inputKind, value)) {
          errors++;
          if (!firstError) {
            firstError = { rowKey: row.key, date: day.date };
          }
        }
      }

      stats[row.key] = { changes, errors };
      valuesByRow[row.key] = rowValues;
      totalChanges += changes;
      totalErrors += errors;
      if (changes > 0) changedRows++;
    }

    return { stats, valuesByRow, totalChanges, changedRows, totalErrors, firstError };
  }, [baseline, days, edits, rows]);

  useEffect(() => {
    if (!pendingFocus) return;
    const rowIndex = rows.findIndex((row) => row.key === pendingFocus.rowKey);
    if (rowIndex < 0) {
      setPendingFocus(null);
      return;
    }
    const element = document.getElementById(
      `${baseId}-row-${rowIndex}-${pendingFocus.date}`,
    );
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      element.focus();
      element.select();
      setPendingFocus(null);
    }
  }, [baseId, expandedKeys, pendingFocus, rows]);

  const handleFieldChange = useCallback(
    (rowKey: string, date: string, value: string) => {
      setEdits((prev) => {
        const base = baseline[rowKey]?.[date] ?? '';
        const prevRow = prev[rowKey] ?? {};
        const prevValue = prevRow[date];
        if (prevValue === undefined && value === base) return prev;

        const nextRow = { ...prevRow };
        if (value === base) {
          delete nextRow[date];
        } else {
          nextRow[date] = value;
        }

        const next = { ...prev };
        if (Object.keys(nextRow).length === 0) {
          delete next[rowKey];
        } else {
          next[rowKey] = nextRow;
        }
        return next;
      });
    },
    [baseline],
  );

  const handleToggleCard = useCallback((rowKey: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) {
        next.delete(rowKey);
      } else {
        next.add(rowKey);
      }
      return next;
    });
  }, []);

  const handleFillAllDays = useCallback(
    (rowKey: string, sourceDate: string) => {
      const sourceValue = derived.valuesByRow[rowKey]?.[sourceDate] ?? '';
      if (sourceValue === '') return;

      setEdits((prev) => {
        const next = { ...prev };
        const nextRow = { ...(prev[rowKey] ?? {}) };
        for (const day of days) {
          const base = baseline[rowKey]?.[day.date] ?? '';
          if (sourceValue === base) {
            delete nextRow[day.date];
          } else {
            nextRow[day.date] = sourceValue;
          }
        }
        if (Object.keys(nextRow).length === 0) {
          delete next[rowKey];
        } else {
          next[rowKey] = nextRow;
        }
        return next;
      });
    },
    [baseline, days, derived.valuesByRow],
  );

  const handleClearRow = useCallback(
    async (rowKey: string, title: string) => {
      const confirmed = await confirm({
        title: 'Очистить строку?',
        message: `Все 7 дней строки «${title}» будут очищены в черновике.`,
        confirmLabel: 'Очистить',
        cancelLabel: 'Отмена',
        danger: true,
      });
      if (!confirmed) return;

      setEdits((prev) => {
        const next = { ...prev };
        const nextRow = { ...(prev[rowKey] ?? {}) };
        for (const day of days) {
          const base = baseline[rowKey]?.[day.date] ?? '';
          if (base === '') {
            delete nextRow[day.date];
          } else {
            nextRow[day.date] = '';
          }
        }
        if (Object.keys(nextRow).length === 0) {
          delete next[rowKey];
        } else {
          next[rowKey] = nextRow;
        }
        return next;
      });
    },
    [baseline, confirm, days],
  );

  const handlePaste = useCallback(
    (rowKey: string, date: string, event: ClipboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const text = event.clipboardData.getData('text/plain');
      const grid = parseClipboardGrid(text);
      if (!grid) return;

      let clipboardValues: string[] | null = null;
      if (grid.length === 1 && grid[0].length > 1) {
        clipboardValues = grid[0];
      } else if (grid.length > 1 && grid.every((row) => row.length === 1)) {
        clipboardValues = grid.map((row) => row[0]);
      }
      if (!clipboardValues) return;

      const startIndex = days.findIndex((day) => day.date === date);
      if (startIndex < 0) return;

      event.preventDefault();
      const applicable = clipboardValues.slice(0, days.length - startIndex);
      const skipped = clipboardValues.length - applicable.length;
      if (applicable.length === 0) return;

      setEdits((prev) => {
        const next = { ...prev };
        const nextRow = { ...(prev[rowKey] ?? {}) };
        applicable.forEach((value, offset) => {
          const targetDate = days[startIndex + offset]?.date;
          if (!targetDate) return;
          const base = baseline[rowKey]?.[targetDate] ?? '';
          if (value === base) {
            delete nextRow[targetDate];
          } else {
            nextRow[targetDate] = value;
          }
        });
        if (Object.keys(nextRow).length === 0) {
          delete next[rowKey];
        } else {
          next[rowKey] = nextRow;
        }
        return next;
      });

      toast.success(`Вставлено ячеек: ${applicable.length}`, {
        description:
          skipped > 0
            ? `Лишние значения за пределами недели пропущены: ${skipped}`
            : undefined,
      });
    },
    [baseline, days],
  );

  const handleErrorCounterPress = useCallback(() => {
    if (!derived.firstError) return;
    const target = derived.firstError;
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      next.add(target.rowKey);
      return next;
    });
    setPendingFocus(target);
  }, [derived.firstError]);

  const handleApply = useCallback(() => {
    if (derived.totalErrors > 0 || derived.totalChanges === 0) return;

    const changes: BulkEditFieldChange[] = [];
    for (const row of rows) {
      const rowEdits = edits[row.key];
      if (!rowEdits) continue;
      for (const day of days) {
        if (!Object.prototype.hasOwnProperty.call(rowEdits, day.date)) continue;
        const value = rowEdits[day.date];
        const base = baseline[row.key]?.[day.date] ?? '';
        if (value === base) continue;
        if (row.kind === 'metric') {
          changes.push({
            kind: 'metric',
            metricKey: row.metricKey ?? row.key,
            date: day.date,
            value,
          });
        } else if (row.vehicleId !== undefined) {
          changes.push({
            kind: 'machinery',
            vehicleId: row.vehicleId,
            date: day.date,
            value,
          });
        }
      }
    }

    if (changes.length === 0) return;
    onApply(changes);
    toast.success(`Применено изменений: ${changes.length}`, {
      description: 'Изменения внесены в черновик — нажмите «Сохранить».',
    });
    onClose();
  }, [baseline, days, derived.totalChanges, derived.totalErrors, edits, onApply, onClose, rows]);

  const changesSummary =
    derived.totalChanges === 0
      ? 'Изменений нет'
      : `${pluralize(derived.totalChanges, ['изменение', 'изменения', 'изменений'])} в ${pluralize(
        derived.changedRows,
        ['строке', 'строках', 'строках'],
      )}`;
  const errorsSummary =
    derived.totalErrors > 0
      ? pluralize(derived.totalErrors, ['ошибка', 'ошибки', 'ошибок'])
      : null;
  const applyDisabled = derived.totalErrors > 0 || derived.totalChanges === 0;

  return (
    <Modal.Backdrop
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading
              ref={headingRef}
              className="outline-none"
              tabIndex={-1}
            >
              Редактировать {pluralize(rows.length, ['строку', 'строки', 'строк'])}
            </Modal.Heading>
            <div className="text-muted mt-0.5 text-xs" aria-live="polite">
              <span>{changesSummary}</span>
              {errorsSummary ? (
                <>
                  {' · '}
                  <button
                    className="text-danger cursor-pointer font-medium hover:underline"
                    type="button"
                    onClick={handleErrorCounterPress}
                  >
                    {errorsSummary}
                  </button>
                </>
              ) : null}
            </div>
            {hasExistingDraftChanges ? (
              <p className="text-muted mt-1 text-[11px] leading-snug">
                В таблице уже есть несохранённые правки — здесь считаются только изменения этой формы.
              </p>
            ) : null}
          </Modal.Header>

          <Modal.Body className="max-h-[70vh] space-y-2 overflow-y-auto">
            {rows.map((row, index) => {
              const stat = derived.stats[row.key] ?? { changes: 0, errors: 0 };
              const panelId = `${baseId}-card-panel-${index}`;
              return (
                <BulkEditRecordCard
                  key={row.key}
                  baselineValues={baseline[row.key] ?? {}}
                  changeCount={stat.changes}
                  days={days}
                  errorCount={stat.errors}
                  fieldIdPrefix={`${baseId}-row-${index}`}
                  inputKind={row.inputKind}
                  isExpanded={expandedKeys.has(row.key)}
                  panelId={panelId}
                  rowKey={row.key}
                  title={row.title}
                  values={derived.valuesByRow[row.key] ?? {}}
                  onChange={(date, value) => handleFieldChange(row.key, date, value)}
                  onClearRow={() => void handleClearRow(row.key, row.title)}
                  onFillAllDays={(date) => handleFillAllDays(row.key, date)}
                  onPaste={(date, event) => handlePaste(row.key, date, event)}
                  onToggle={() => handleToggleCard(row.key)}
                />
              );
            })}
          </Modal.Body>

          <Modal.Footer className="flex justify-end gap-2">
            <Button type="button" variant="tertiary" onPress={onClose}>
              Отмена
            </Button>
            <Button
              isDisabled={applyDisabled}
              type="button"
              variant="primary"
              onPress={handleApply}
            >
              Применить к таблице
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
