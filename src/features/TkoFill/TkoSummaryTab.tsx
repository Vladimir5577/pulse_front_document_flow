'use client';

import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileArrowDown,
  GeoPolygons,
} from '@gravity-ui/icons';
import { Button, Skeleton } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { downloadAuthedFile } from '@/lib/download';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchTkoSummaryWeek } from '@/redux/tkoFill/tkoFillThunk';

import {
  buildTkoExportFilename,
  buildTkoExportUrl,
  formatTkoNumber,
  formatWeekRangeLabel,
} from './utils';

type TkoSummaryTabProps = {
  onOpenDetailView: (weekStart: string) => void;
};

export function TkoSummaryTab({ onOpenDetailView }: TkoSummaryTabProps) {
  const dispatch = useAppDispatch();
  const { summaryData, summaryLoading, summaryError } = useAppSelector(
    (state) => state.tkoFill,
  );

  const [week, setWeek] = useState<string>('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    void dispatch(fetchTkoSummaryWeek({ week: week || undefined }));
  }, [dispatch, week]);

  const currentWeekStart = summaryData?.week.start ?? '';
  const weekLabel = summaryData
    ? formatWeekRangeLabel(summaryData.week.start, summaryData.week.end)
    : '';

  const handleExport = useCallback(async () => {
    if (!currentWeekStart || exporting) return;
    setExporting(true);
    try {
      const url = buildTkoExportUrl({
        level: 'summary',
        period: currentWeekStart,
      });
      const filename = buildTkoExportFilename('summary', currentWeekStart);
      await downloadAuthedFile(url, filename);
    } catch {
      // apiFetch уже показал тост
    } finally {
      setExporting(false);
    }
  }, [currentWeekStart, exporting]);

  const metrics = summaryData?.metrics ?? [];
  const rows = summaryData?.rows ?? [];
  const totals = summaryData?.totals ?? {};

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="border-border bg-default/20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
        <Button
          isDisabled={summaryLoading}
          size="sm"
          type="button"
          variant="secondary"
          onPress={() => onOpenDetailView(currentWeekStart || week)}
        >
          <Eye className="size-4" />
          Детальный просмотр
        </Button>

        <div className="flex items-center gap-2">
          <ButtonIcon
            isDisabled={!summaryData?.week.prev || summaryLoading}
            label="Предыдущая неделя"
            size="sm"
            variant="secondary"
            onPress={() => {
              if (summaryData?.week.prev) setWeek(summaryData.week.prev);
            }}
          >
            <ChevronLeft className="size-4" />
          </ButtonIcon>
          <span className="text-foreground text-sm font-semibold whitespace-nowrap">
            {weekLabel ? `Период ${weekLabel}` : 'Загрузка недели…'}
          </span>
          <ButtonIcon
            isDisabled={!summaryData?.week.next || summaryLoading}
            label="Следующая неделя"
            size="sm"
            variant="secondary"
            onPress={() => {
              if (summaryData?.week.next) setWeek(summaryData.week.next);
            }}
          >
            <ChevronRight className="size-4" />
          </ButtonIcon>
        </div>

        <Button
          isDisabled={!currentWeekStart || summaryLoading || exporting}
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

      {summaryError ? (
        <p className="text-danger text-sm" role="alert">
          {summaryError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-auto">
        {summaryLoading && !summaryData ? (
          <div className="space-y-2 p-2" aria-hidden>
            {Array.from({ length: 8 }).map((_, idx) => (
              <Skeleton key={idx} className="h-9 w-full rounded-lg" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <GeoPolygons className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Нет активных полигонов</EmptyState.Title>
              <EmptyState.Description>
                Сводка формируется по активным полигонам за выбранную неделю.
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : (
          <div
            className={cn(
              'border-border bg-surface overflow-x-auto rounded-xl border transition-opacity',
              summaryLoading && 'opacity-60',
            )}
          >
            <table className="w-full min-w-[1100px] border-collapse text-sm">
              <thead>
                <tr className="bg-surface-secondary border-separator border-b text-xs font-medium">
                  <th className="bg-surface-secondary border-separator text-foreground sticky top-0 left-0 z-20 min-w-[200px] border-r px-3 py-2.5 text-left">
                    Полигон
                  </th>
                  {metrics.map((metric) => (
                    <th
                      key={metric.key}
                      className="bg-surface-secondary text-foreground sticky top-0 z-10 min-w-[100px] px-2.5 py-2 text-center"
                    >
                      <div className="leading-tight font-semibold">{metric.name}</div>
                      {metric.unit ? (
                        <div className="text-muted mt-0.5 text-[11px] font-normal">
                          {metric.unit}
                        </div>
                      ) : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="bg-warning/15 border-warning/40 border-y-2 font-semibold">
                  <td className="bg-surface border-separator text-foreground sticky left-0 z-10 border-r p-0 whitespace-nowrap">
                    <div className="bg-warning/15 px-3 py-2.5">Итого по всем</div>
                  </td>
                  {metrics.map((metric) => {
                    const formatted = formatTkoNumber(totals[metric.key], { hideZero: true });
                    return (
                      <td
                        key={metric.key}
                        className={cn(
                          'px-2.5 py-2.5 text-right font-mono whitespace-nowrap tabular-nums',
                          formatted === '—' && 'text-muted font-normal',
                        )}
                      >
                        {formatted}
                      </td>
                    );
                  })}
                </tr>

                {rows.map((row) => (
                  <tr
                    key={row.polygonId}
                    className="border-separator border-b last:border-b-0 hover:bg-default/15"
                  >
                    <td className="bg-surface border-separator text-foreground sticky left-0 z-10 border-r px-3 py-2 font-medium">
                      {row.name}
                    </td>
                    {metrics.map((metric) => {
                      const formatted = formatTkoNumber(row.values?.[metric.key], {
                        hideZero: true,
                      });
                      return (
                        <td
                          key={metric.key}
                          className={cn(
                            'px-2.5 py-2 text-right font-mono whitespace-nowrap tabular-nums',
                            formatted === '—' && 'text-muted',
                          )}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
