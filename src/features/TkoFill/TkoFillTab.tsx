'use client';

import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileArrowDown,
  FloppyDisk,
  GeoPolygons,
  ListUl,
} from '@gravity-ui/icons';
import { Button, Chip, Skeleton, Tooltip } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { type ClipboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { isApiError } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchTkoFillWeek, saveTkoFillWeek } from '@/redux/tkoFill/tkoFillThunk';
import type { TkoDayReportResponse } from '@/types/features/tkoFill';

import { MACHINERY_WORK_METRIC_KEY, TIMED_EVENT_METRIC_KEYS } from './constants';
import { MachineryWorkModal } from './MachineryWorkModal';
import { TimedEventModal } from './TimedEventModal';
import { TkoPolygonSidebar } from './TkoPolygonSidebar';
import {
  buildTkoExportFilename,
  buildTkoExportUrl,
  parseClipboardGrid,
  parseTkoNumber,
} from './utils';

type DraftGrid = Record<string, Record<string, string>>;

type ErrorCell = {
  date: string;
  metric: string;
  message?: string;
};

type ActiveMachineryModal = {
  date: string;
  metricKey: string;
  subtitle: string;
};

type ActiveTimedModal = {
  date: string;
  metricKey: string;
  title: string;
  placeholder: string;
  subtitle: string;
};

type TkoFillTabProps = {
  onDirtyChange?: (dirty: boolean) => void;
};

function buildSnapshot(data: TkoDayReportResponse): DraftGrid {
  const result: DraftGrid = {};
  for (const day of data.days) {
    const row: Record<string, string> = {};
    for (const metric of data.metrics) {
      row[metric.key] = day.values?.[metric.key] ?? '';
    }
    result[day.date] = row;
  }
  return result;
}

function cellKey(date: string, metricKey: string): string {
  return `${date}:${metricKey}`;
}

export function TkoFillTab({ onDirtyChange }: TkoFillTabProps) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const { fillData, fillLoading, fillError, fillSaving } = useAppSelector(
    (state) => state.tkoFill,
  );

  const [requestedPolygonId, setRequestedPolygonId] = useState<number | null>(null);
  const [requestedWeek, setRequestedWeek] = useState<string>('');
  const [draft, setDraft] = useState<DraftGrid>({});
  const [initialSnapshot, setInitialSnapshot] = useState<DraftGrid>({});
  const [errorCell, setErrorCell] = useState<ErrorCell | null>(null);
  const [exporting, setExporting] = useState(false);

  const [machineryModal, setMachineryModal] = useState<ActiveMachineryModal | null>(null);
  const [timedModal, setTimedModal] = useState<ActiveTimedModal | null>(null);

  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  useEffect(() => {
    void dispatch(
      fetchTkoFillWeek({
        polygonId: requestedPolygonId,
        week: requestedWeek || undefined,
      }),
    );
  }, [dispatch, requestedPolygonId, requestedWeek]);

  useEffect(() => {
    if (!fillData) return;
    const snap = buildSnapshot(fillData);
    setInitialSnapshot(snap);
    setDraft(snap);
    setErrorCell(null);
  }, [fillData]);

  const isDirty = useMemo(() => {
    const dates = Object.keys(initialSnapshot);
    for (const date of dates) {
      const initDay = initialSnapshot[date];
      const draftDay = draft[date];
      if (!initDay || !draftDay) return true;
      for (const key of Object.keys(initDay)) {
        if ((draftDay[key] ?? '') !== (initDay[key] ?? '')) {
          return true;
        }
      }
    }
    return false;
  }, [draft, initialSnapshot]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const confirmDiscardIfDirty = useCallback(async (): Promise<boolean> => {
    if (!isDirty) return true;
    return confirm({
      title: 'Есть несохранённые изменения',
      message: 'Внесённые правки за эту неделю не сохранены. Продолжить без сохранения?',
      confirmLabel: 'Продолжить без сохранения',
      cancelLabel: 'Остаться',
      danger: true,
    });
  }, [confirm, isDirty]);

  const handleSelectPolygon = useCallback(
    async (polygonId: number) => {
      if (polygonId === fillData?.selectedPolygonId) return;
      const ok = await confirmDiscardIfDirty();
      if (!ok) return;
      setRequestedPolygonId(polygonId);
    },
    [confirmDiscardIfDirty, fillData?.selectedPolygonId],
  );

  const handleSwitchWeek = useCallback(
    async (targetWeek: string) => {
      if (!targetWeek) return;
      const ok = await confirmDiscardIfDirty();
      if (!ok) return;
      setRequestedWeek(targetWeek);
    },
    [confirmDiscardIfDirty],
  );

  const handleCellChange = useCallback((date: string, metricKey: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      [date]: {
        ...(prev[date] ?? {}),
        [metricKey]: value,
      },
    }));
    setErrorCell((prev) =>
      prev && prev.date === date && prev.metric === metricKey ? null : prev,
    );
  }, []);

  const handleCellPaste = useCallback(
    (
      event: ClipboardEvent<HTMLInputElement>,
      startMetricIndex: number,
      startDayIndex: number,
    ) => {
      if (!fillData) return;
      const text = event.clipboardData.getData('text/plain');
      const grid = parseClipboardGrid(text);
      if (!grid) return;

      event.preventDefault();

      const updates: Array<{ date: string; metricKey: string; value: string }> = [];
      let skippedCount = 0;

      for (let r = 0; r < grid.length; r++) {
        const targetMetric = fillData.metrics[startMetricIndex + r];
        const rowValues = grid[r];

        for (let c = 0; c < rowValues.length; c++) {
          const targetDay = fillData.days[startDayIndex + c];
          if (!targetMetric || !targetDay) {
            skippedCount++;
            continue;
          }
          updates.push({
            date: targetDay.date,
            metricKey: targetMetric.key,
            value: rowValues[c],
          });
        }
      }

      if (updates.length === 0) return;

      const updatedKeys = new Set(updates.map((u) => cellKey(u.date, u.metricKey)));

      setDraft((prev) => {
        const next: DraftGrid = { ...prev };
        for (const { date, metricKey, value } of updates) {
          if (next[date] === prev[date]) {
            next[date] = { ...(prev[date] ?? {}) };
          }
          next[date][metricKey] = value;
        }
        return next;
      });

      setErrorCell((prev) =>
        prev && updatedKeys.has(cellKey(prev.date, prev.metric)) ? null : prev,
      );

      toast.success(`Вставлено ячеек: ${updates.length}`, {
        description:
          skippedCount > 0
            ? `Не поместилось в границы таблицы: ${skippedCount}`
            : undefined,
      });
    },
    [fillData],
  );

  const focusCell = useCallback((date: string, metricKey: string) => {
    const el = inputRefs.current.get(cellKey(date, metricKey));
    if (el) {
      el.focus();
      el.select();
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!fillData || fillData.selectedPolygonId === null || fillLoading || fillSaving) return;

    // Клиентская валидация всех числовых ячеек в порядке обхода по дням
    for (const day of fillData.days) {
      for (const metric of fillData.metrics) {
        if (metric.type !== 'num') continue;
        const raw = draft[day.date]?.[metric.key] ?? '';
        const parsed = parseTkoNumber(raw);
        if (!parsed.valid) {
          const msg = `Некорректное число: «${metric.label}» (${day.dow} ${day.short})`;
          setErrorCell({ date: day.date, metric: metric.key, message: msg });
          focusCell(day.date, metric.key);
          toast.error('Проверьте введённые данные', { description: msg });
          return;
        }
      }
    }

    try {
      await dispatch(
        saveTkoFillWeek({
          polygon_id: fillData.selectedPolygonId,
          days: draft,
        }),
      );
      setErrorCell(null);
      toast.success('Данные сохранены');
      await dispatch(
        fetchTkoFillWeek({
          polygonId: fillData.selectedPolygonId,
          week: fillData.week,
        }),
      );
    } catch (err: unknown) {
      if (isApiError(err) && err.data) {
        const errDate = typeof err.data.date === 'string' ? err.data.date : null;
        const errMetric = typeof err.data.metric === 'string' ? err.data.metric : null;
        if (errDate && errMetric) {
          const metricLabel =
            fillData.metrics.find((m) => m.key === errMetric)?.label ?? errMetric;
          const dayInfo = fillData.days.find((d) => d.date === errDate);
          const dayLabel = dayInfo ? `${dayInfo.dow} ${dayInfo.short}` : errDate;
          setErrorCell({
            date: errDate,
            metric: errMetric,
            message: `Некорректное число: «${metricLabel}» (${dayLabel})`,
          });
          focusCell(errDate, errMetric);
        }
      }
    }
  }, [dispatch, draft, fillData, fillLoading, fillSaving, focusCell]);

  const handleExport = useCallback(async () => {
    if (!fillData || fillData.selectedPolygonId === null || exporting) return;
    setExporting(true);
    try {
      const url = buildTkoExportUrl({
        level: 'day',
        period: fillData.week,
        polygonId: fillData.selectedPolygonId,
      });
      const filename = buildTkoExportFilename('day', fillData.week);
      await downloadAuthedFile(url, filename);
    } catch {
      // apiFetch уже показал тост
    } finally {
      setExporting(false);
    }
  }, [exporting, fillData]);

  const polygons = fillData?.polygons ?? [];
  const selectedPolygonId = fillData?.selectedPolygonId ?? null;
  const metrics = fillData?.metrics ?? [];
  const days = fillData?.days ?? [];

  const activeMachineryValue = machineryModal
    ? (draft[machineryModal.date]?.[machineryModal.metricKey] ?? '')
    : '';
  const activeTimedValue = timedModal
    ? (draft[timedModal.date]?.[timedModal.metricKey] ?? '')
    : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
      <TkoPolygonSidebar
        loading={fillLoading}
        polygons={polygons}
        selectedPolygonId={selectedPolygonId}
        onSelect={(id) => void handleSelectPolygon(id)}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="border-border bg-default/20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <ButtonIcon
              isDisabled={!fillData?.prevWeek || fillLoading}
              label="Предыдущая неделя"
              size="sm"
              variant="secondary"
              onPress={() => {
                if (fillData?.prevWeek) void handleSwitchWeek(fillData.prevWeek);
              }}
            >
              <ChevronLeft className="size-4" />
            </ButtonIcon>
            <span className="text-foreground text-sm font-semibold whitespace-nowrap">
              {fillData?.weekLabel ? `Период ${fillData.weekLabel}` : 'Загрузка периода…'}
            </span>
            <ButtonIcon
              isDisabled={!fillData?.nextWeek || fillLoading}
              label="Следующая неделя"
              size="sm"
              variant="secondary"
              onPress={() => {
                if (fillData?.nextWeek) void handleSwitchWeek(fillData.nextWeek);
              }}
            >
              <ChevronRight className="size-4" />
            </ButtonIcon>
            {isDirty ? (
              <Chip color="warning" size="sm" variant="soft">
                <Chip.Label>Есть несохранённые правки</Chip.Label>
              </Chip>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tooltip delay={300}>
              <Button
                isDisabled={selectedPolygonId === null || fillLoading || exporting}
                isPending={exporting}
                size="sm"
                type="button"
                variant="secondary"
                onPress={() => void handleExport()}
              >
                <FileArrowDown className="size-4" />
                Выгрузить в Excel
              </Button>
              <Tooltip.Content>Выгружаются сохранённые данные</Tooltip.Content>
            </Tooltip>
            <Button
              isDisabled={selectedPolygonId === null || fillLoading || fillSaving}
              isPending={fillSaving}
              size="sm"
              type="button"
              variant="primary"
              onPress={() => void handleSave()}
            >
              <FloppyDisk className="size-4" />
              Сохранить
            </Button>
          </div>
        </div>

        {fillError ? (
          <p className="text-danger text-sm" role="alert">
            {fillError}
          </p>
        ) : null}

        {errorCell?.message ? (
          <div
            className="border-danger/40 bg-danger/10 text-danger rounded-xl border px-3.5 py-2 text-sm"
            role="alert"
          >
            {errorCell.message}
          </div>
        ) : null}

        <div className="min-h-0 flex-1 overflow-auto">
          {fillLoading && !fillData ? (
            <div className="space-y-2 p-2" aria-hidden>
              {Array.from({ length: 10 }).map((_, idx) => (
                <Skeleton key={idx} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          ) : selectedPolygonId === null ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <GeoPolygons className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Выберите полигон</EmptyState.Title>
                <EmptyState.Description>
                  {polygons.length === 0
                    ? 'В системе нет активных полигонов.'
                    : 'Выберите полигон в списке слева для заполнения суточной отчётности.'}
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : (
            <form
              className={cn(
                'border-border bg-surface overflow-x-auto rounded-xl border transition-opacity',
                fillLoading && 'pointer-events-none opacity-60',
              )}
              onSubmit={(event) => {
                event.preventDefault();
                void handleSave();
              }}
            >
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-secondary border-separator border-b text-xs font-medium">
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 left-0 z-20 min-w-[210px] border-r px-3 py-2.5 text-left">
                      Метрики
                    </th>
                    {days.map((day) => (
                      <th
                        key={day.date}
                        className="bg-surface-secondary text-foreground sticky top-0 z-10 min-w-[115px] px-2 py-2 text-center"
                      >
                        <div className="font-semibold">{day.dow}</div>
                        <div className="text-muted font-mono text-[11px] font-normal">
                          {day.short}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((metric, metricIndex) => {
                    const isMachinery = metric.key === MACHINERY_WORK_METRIC_KEY;
                    const isTimed = TIMED_EVENT_METRIC_KEYS.has(metric.key);

                    return (
                      <tr
                        key={metric.key}
                        className="border-separator border-b last:border-b-0 hover:bg-default/15"
                      >
                        <td className="bg-surface border-separator sticky left-0 z-10 border-r px-3 py-2 align-middle font-medium whitespace-nowrap">
                          <span className="text-foreground">{metric.label}</span>
                        </td>

                        {days.map((day, dayIndex) => {
                          const tabIndex = dayIndex * metrics.length + metricIndex + 1;
                          const value = draft[day.date]?.[metric.key] ?? '';
                          const isClientInvalid =
                            metric.type === 'num' && !parseTkoNumber(value).valid;
                          const isServerInvalid =
                            errorCell?.date === day.date && errorCell?.metric === metric.key;
                          const isInvalid = isClientInvalid || isServerInvalid;
                          const refKey = cellKey(day.date, metric.key);

                          const setRef = (node: HTMLInputElement | null) => {
                            if (node) {
                              inputRefs.current.set(refKey, node);
                            } else {
                              inputRefs.current.delete(refKey);
                            }
                          };

                          const baseInputClass = cn(
                            'bg-background text-foreground placeholder:text-muted/60 h-8 w-full rounded-lg border px-2 text-sm transition-colors outline-none',
                            'focus:border-accent focus:ring-2 focus:ring-accent/25',
                            isInvalid
                              ? 'border-danger bg-danger/5 ring-1 ring-danger/40'
                              : 'border-border',
                          );

                          return (
                            <td key={day.date} className="px-1.5 py-1.5 align-middle">
                              {metric.type === 'num' ? (
                                <input
                                  ref={setRef}
                                  aria-invalid={isInvalid}
                                  aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                  className={cn(baseInputClass, 'min-w-[92px] text-right font-mono tabular-nums')}
                                  inputMode="decimal"
                                  tabIndex={tabIndex}
                                  type="text"
                                  value={value}
                                  onChange={(e) =>
                                    handleCellChange(day.date, metric.key, e.target.value)
                                  }
                                  onPaste={(e) => handleCellPaste(e, metricIndex, dayIndex)}
                                />
                              ) : isMachinery ? (
                                <div className="flex min-w-[180px] items-center gap-1">
                                  <input
                                    ref={setRef}
                                    aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                    className={baseInputClass}
                                    tabIndex={tabIndex}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleCellChange(day.date, metric.key, e.target.value)
                                    }
                                    onPaste={(e) => handleCellPaste(e, metricIndex, dayIndex)}
                                  />
                                  <button
                                    aria-label={`Конструктор «Работа техники» (${day.dow} ${day.short})`}
                                    className="border-border bg-default/30 text-muted hover:bg-default/60 hover:text-foreground inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors"
                                    tabIndex={-1}
                                    title="Заполнить список техники"
                                    type="button"
                                    onClick={() =>
                                      setMachineryModal({
                                        date: day.date,
                                        metricKey: metric.key,
                                        subtitle: `${day.dow} ${day.short}`,
                                      })
                                    }
                                  >
                                    <ListUl className="size-4" />
                                  </button>
                                </div>
                              ) : isTimed ? (
                                <div className="flex min-w-[180px] items-center gap-1">
                                  <input
                                    ref={setRef}
                                    aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                    className={baseInputClass}
                                    tabIndex={tabIndex}
                                    type="text"
                                    value={value}
                                    onChange={(e) =>
                                      handleCellChange(day.date, metric.key, e.target.value)
                                    }
                                    onPaste={(e) => handleCellPaste(e, metricIndex, dayIndex)}
                                  />
                                  <button
                                    aria-label={`Конструктор интервалов «${metric.label}» (${day.dow} ${day.short})`}
                                    className="border-border bg-default/30 text-muted hover:bg-default/60 hover:text-foreground inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors"
                                    tabIndex={-1}
                                    title="Заполнить интервалы времени"
                                    type="button"
                                    onClick={() =>
                                      setTimedModal({
                                        date: day.date,
                                        metricKey: metric.key,
                                        title: metric.label,
                                        placeholder: `Например, ${metric.label.toLowerCase()}`,
                                        subtitle: `${day.dow} ${day.short}`,
                                      })
                                    }
                                  >
                                    <Clock className="size-4" />
                                  </button>
                                </div>
                              ) : (
                                <input
                                  ref={setRef}
                                  aria-label={`${metric.label} — ${day.dow} ${day.short}`}
                                  className={cn(baseInputClass, 'min-w-[140px]')}
                                  tabIndex={tabIndex}
                                  type="text"
                                  value={value}
                                  onChange={(e) =>
                                    handleCellChange(day.date, metric.key, e.target.value)
                                  }
                                  onPaste={(e) => handleCellPaste(e, metricIndex, dayIndex)}
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </form>
          )}
        </div>
      </div>

      <MachineryWorkModal
        initialValue={activeMachineryValue}
        isOpen={machineryModal !== null}
        subtitle={machineryModal?.subtitle}
        onApply={(value) => {
          if (machineryModal) {
            handleCellChange(machineryModal.date, machineryModal.metricKey, value);
          }
        }}
        onClose={() => setMachineryModal(null)}
      />

      <TimedEventModal
        initialValue={activeTimedValue}
        isOpen={timedModal !== null}
        placeholder={timedModal?.placeholder ?? ''}
        subtitle={timedModal?.subtitle}
        title={timedModal?.title ?? 'Интервал'}
        onApply={(value) => {
          if (timedModal) {
            handleCellChange(timedModal.date, timedModal.metricKey, value);
          }
        }}
        onClose={() => setTimedModal(null)}
      />
    </div>
  );
}
