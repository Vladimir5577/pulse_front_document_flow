'use client';

import {
  ChevronLeft,
  ChevronRight,
  FileArrowDown,
  GeoPolygons,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Skeleton } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { downloadAuthedFile } from '@/lib/download';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchTkoViewDays,
  fetchTkoViewMonths,
  fetchTkoViewWeeks,
} from '@/redux/tkoFill/tkoFillThunk';
import type { TkoViewLevel } from '@/types/features/tkoFill';

import { TKO_VIEW_LEVELS } from './constants';
import { TkoPolygonSidebar } from './TkoPolygonSidebar';
import {
  buildTkoExportFilename,
  buildTkoExportUrl,
  formatTkoNumber,
} from './utils';

export type TkoViewJumpTarget = {
  level: TkoViewLevel;
  period: string;
  token: number;
};

type TkoViewTabProps = {
  jumpTarget?: TkoViewJumpTarget | null;
};

const LEVEL_HINTS: Record<TkoViewLevel, string> = {
  month: 'Суммарные данные по месяцам года — клик по месяцу откроет понедельно',
  week: 'Суммарные данные по неделям месяца — клик по неделе откроет детально',
  day: 'Суточная отчётность по полигону с итогом за неделю',
};

export function TkoViewTab({ jumpTarget }: TkoViewTabProps) {
  const dispatch = useAppDispatch();
  const { viewDayData, viewPeriodData, viewLoading, viewError } = useAppSelector(
    (state) => state.tkoFill,
  );

  const [level, setLevel] = useState<TkoViewLevel>(jumpTarget?.level ?? 'day');
  const [polygonId, setPolygonId] = useState<number | null>(null);
  const [period, setPeriod] = useState<string>(jumpTarget?.period ?? '');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!jumpTarget) return;
    setLevel(jumpTarget.level);
    setPeriod(jumpTarget.period);
  }, [jumpTarget]);

  useEffect(() => {
    if (level === 'day') {
      void dispatch(fetchTkoViewDays({ polygonId, week: period || undefined }));
    } else if (level === 'week') {
      void dispatch(fetchTkoViewWeeks({ polygonId, month: period || undefined }));
    } else {
      void dispatch(fetchTkoViewMonths({ polygonId, year: period || undefined }));
    }
  }, [dispatch, level, period, polygonId]);

  const activeData = level === 'day' ? viewDayData : viewPeriodData;
  const polygons = activeData?.polygons ?? [];
  const selectedPolygonId = activeData?.selectedPolygonId ?? null;
  const metrics = activeData?.metrics ?? [];

  const currentPeriod = level === 'day' ? (viewDayData?.week ?? '') : (viewPeriodData?.period ?? '');
  const periodLabel =
    level === 'day'
      ? viewDayData?.weekLabel
        ? `Период ${viewDayData.weekLabel}`
        : ''
      : (viewPeriodData?.periodLabel ?? '');
  const prevPeriod =
    level === 'day' ? (viewDayData?.prevWeek ?? '') : (viewPeriodData?.prevPeriod ?? '');
  const nextPeriod =
    level === 'day' ? (viewDayData?.nextWeek ?? '') : (viewPeriodData?.nextPeriod ?? '');

  const handleLevelChange = useCallback((key: Key) => {
    const next = String(key);
    if (next === 'month' || next === 'week' || next === 'day') {
      setLevel(next);
      setPeriod('');
    }
  }, []);

  const handleDrillDown = useCallback(
    (colKey: string) => {
      if (viewLoading || !colKey) return;
      if (level === 'month') {
        setLevel('week');
        setPeriod(colKey);
      } else if (level === 'week') {
        setLevel('day');
        setPeriod(colKey);
      }
    },
    [level, viewLoading],
  );

  const handleExport = useCallback(async () => {
    if (selectedPolygonId === null || !currentPeriod || exporting) return;
    setExporting(true);
    try {
      const url = buildTkoExportUrl({
        level,
        period: currentPeriod,
        polygonId: selectedPolygonId,
      });
      const filename = buildTkoExportFilename(level, currentPeriod);
      await downloadAuthedFile(url, filename);
    } catch {
      // apiFetch уже показал тост
    } finally {
      setExporting(false);
    }
  }, [currentPeriod, exporting, level, selectedPolygonId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
      <TkoPolygonSidebar
        loading={viewLoading}
        polygons={polygons}
        selectedPolygonId={selectedPolygonId}
        onSelect={setPolygonId}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="border-border bg-default/20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
          <Segment
            aria-label="Уровень детализации"
            className="w-full sm:w-auto"
            selectedKey={level}
            size="sm"
            onSelectionChange={handleLevelChange}
          >
            {TKO_VIEW_LEVELS.map((item) => (
              <Segment.Item
                key={item.value}
                className="min-w-fit flex-1 sm:flex-initial"
                id={item.value}
              >
                {item.label}
              </Segment.Item>
            ))}
          </Segment>

          <div className="flex items-center gap-2">
            <ButtonIcon
              isDisabled={!prevPeriod || viewLoading}
              label="Предыдущий период"
              size="sm"
              variant="secondary"
              onPress={() => {
                if (prevPeriod) setPeriod(prevPeriod);
              }}
            >
              <ChevronLeft className="size-4" />
            </ButtonIcon>
            <span className="text-foreground text-sm font-semibold whitespace-nowrap">
              {periodLabel || 'Загрузка периода…'}
            </span>
            <ButtonIcon
              isDisabled={!nextPeriod || viewLoading}
              label="Следующий период"
              size="sm"
              variant="secondary"
              onPress={() => {
                if (nextPeriod) setPeriod(nextPeriod);
              }}
            >
              <ChevronRight className="size-4" />
            </ButtonIcon>
          </div>

          <Button
            isDisabled={selectedPolygonId === null || !currentPeriod || viewLoading || exporting}
            isPending={exporting}
            size="sm"
            type="button"
            variant="secondary"
            onPress={() => void handleExport()}
          >
            <FileArrowDown className="size-4" />
            Выгрузить в Excel
          </Button>
        </div>

        <p className="text-muted text-xs">{LEVEL_HINTS[level]}</p>

        {viewError ? (
          <p className="text-danger text-sm" role="alert">
            {viewError}
          </p>
        ) : null}

        <div className="min-h-0 flex-1 overflow-auto">
          {viewLoading && !activeData ? (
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
                    : 'Выберите полигон в списке слева для просмотра отчётности.'}
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : level === 'day' && viewDayData ? (
            <div
              className={cn(
                'border-border bg-surface overflow-x-auto rounded-xl border transition-opacity',
                viewLoading && 'opacity-60',
              )}
            >
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-secondary border-separator border-b text-xs font-medium">
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 left-0 z-20 min-w-[220px] border-r px-3 py-2.5 text-left">
                      Метрики
                    </th>
                    {viewDayData.days.map((day) => (
                      <th
                        key={day.date}
                        className="bg-surface-secondary text-foreground sticky top-0 z-10 min-w-[100px] px-2.5 py-2 text-center"
                      >
                        <div className="font-semibold">{day.dow}</div>
                        <div className="text-muted font-mono text-[11px] font-normal">
                          {day.short}
                        </div>
                      </th>
                    ))}
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 z-10 min-w-[110px] border-l p-0 text-center font-semibold">
                      <div className="bg-warning/15 px-3 py-2.5">Итого</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((metric) => {
                    const totalRaw = viewDayData.totals?.[metric.key];
                    const formattedTotal = formatTkoNumber(totalRaw, { hideZero: true });

                    return (
                      <tr
                        key={metric.key}
                        className="border-separator border-b last:border-b-0 hover:bg-default/15"
                      >
                        <td className="bg-surface border-separator sticky left-0 z-10 border-r px-3 py-2 align-middle font-medium whitespace-nowrap">
                          {metric.name || metric.label}
                          {metric.unit ? (
                            <span className="text-muted text-xs font-normal">
                              , {metric.unit}
                            </span>
                          ) : null}
                        </td>
                        {viewDayData.days.map((day) => {
                          const raw = day.values?.[metric.key] ?? '';
                          const isEmpty = raw.trim() === '';
                          const display = isEmpty
                            ? '—'
                            : metric.type === 'num'
                              ? formatTkoNumber(raw)
                              : raw;

                          return (
                            <td
                              key={day.date}
                              className={cn(
                                'px-2.5 py-2 align-middle',
                                metric.type === 'num'
                                  ? 'text-right font-mono whitespace-nowrap tabular-nums'
                                  : 'max-w-[220px] text-right text-xs break-words',
                                isEmpty && 'text-muted',
                              )}
                            >
                              {display}
                            </td>
                          );
                        })}
                        <td
                          className={cn(
                            'bg-warning/10 border-separator border-l px-3 py-2 text-right font-mono font-semibold whitespace-nowrap tabular-nums',
                            formattedTotal === '—' && 'text-muted font-normal',
                          )}
                        >
                          {formattedTotal}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : viewPeriodData ? (
            <div
              className={cn(
                'border-border bg-surface overflow-x-auto rounded-xl border transition-opacity',
                viewLoading && 'opacity-60',
              )}
            >
              <table className="w-full min-w-[840px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface-secondary border-separator border-b text-xs font-medium">
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 left-0 z-20 min-w-[220px] border-r px-3 py-2.5 text-left">
                      Метрики
                    </th>
                    {viewPeriodData.columns.map((col) => (
                      <th
                        key={col.key}
                        className="bg-surface-secondary text-foreground sticky top-0 z-10 min-w-[92px] px-2.5 py-2 text-center"
                      >
                        <button
                          className="hover:text-accent cursor-pointer transition-colors hover:underline"
                          title={
                            level === 'month'
                              ? `Открыть понедельно (${col.label})`
                              : `Открыть детально (${col.label})`
                          }
                          type="button"
                          onClick={() => handleDrillDown(col.key)}
                        >
                          <div className="font-semibold whitespace-nowrap">{col.label}</div>
                          {col.sublabel ? (
                            <div className="text-muted font-mono text-[11px] font-normal whitespace-nowrap">
                              {col.sublabel}
                            </div>
                          ) : null}
                        </button>
                      </th>
                    ))}
                    <th className="bg-surface-secondary border-separator text-foreground sticky top-0 z-10 min-w-[110px] border-l p-0 text-center font-semibold">
                      <div className="bg-warning/15 px-3 py-2.5">Итого</div>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.map((metric) => {
                    const totalRaw = viewPeriodData.totals?.[metric.key];
                    const formattedTotal = formatTkoNumber(totalRaw, { hideZero: true });

                    return (
                      <tr
                        key={metric.key}
                        className="border-separator border-b last:border-b-0 hover:bg-default/15"
                      >
                        <td className="bg-surface border-separator sticky left-0 z-10 border-r px-3 py-2 align-middle font-medium whitespace-nowrap">
                          {metric.name || metric.label}
                          {metric.unit ? (
                            <span className="text-muted text-xs font-normal">
                              , {metric.unit}
                            </span>
                          ) : null}
                        </td>
                        {viewPeriodData.columns.map((col) => {
                          const raw = col.values?.[metric.key];
                          const formatted = formatTkoNumber(raw, { hideZero: true });

                          return (
                            <td
                              key={col.key}
                              className={cn(
                                'px-2.5 py-2 text-right font-mono whitespace-nowrap tabular-nums',
                                formatted === '—' && 'text-muted',
                              )}
                            >
                              {formatted}
                            </td>
                          );
                        })}
                        <td
                          className={cn(
                            'bg-warning/10 border-separator border-l px-3 py-2 text-right font-mono font-semibold whitespace-nowrap tabular-nums',
                            formattedTotal === '—' && 'text-muted font-normal',
                          )}
                        >
                          {formattedTotal}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
