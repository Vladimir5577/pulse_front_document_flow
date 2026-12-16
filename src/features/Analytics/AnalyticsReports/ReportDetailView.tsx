'use client';

import { ArrowDownToLine, CircleCheck, Pencil } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useState } from 'react';

import { BackLink } from '@/components/BackLink';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { formatDateTime } from '@/lib/utils';
import type { AnalyticsReportDetailApiResponse } from '@/types/features/analyticsReports';

import {
  confirmAnalyticsReportApi,
  exportAnalyticsReportExcel,
  fetchAnalyticsReportDetail,
  formatReportApiError,
} from './analyticsReportsApi';
import { MetricNotesView } from './MetricNotesView';
import { MetricNameCell } from './ReportMetricsForm';
import { ReportScreenFallback } from './ReportScreenFallback';
import { ReportStatusChip } from './ReportStatusChip';

interface ReportDetailViewProps {
  reportId: number;
}

function formatMetricDisplayValue(type: string, raw: string | undefined): string {
  if (type === 'bool') {
    if (raw === '1') return 'Да';
    if (raw === '0') return 'Нет';
    return '—';
  }
  return raw && raw.trim() !== '' ? raw : '—';
}

export function ReportDetailView({ reportId }: ReportDetailViewProps) {
  const router = useRouter();
  const confirm = useConfirm();

  const [report, setReport] = useState<AnalyticsReportDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loadReport = useCallback(async () => {
    if (!Number.isInteger(reportId) || reportId <= 0) {
      setError('Некорректный идентификатор отчёта.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setReport(await fetchAnalyticsReportDetail(reportId, false));
    } catch (e: unknown) {
      setError(formatReportApiError(e, 'Не удалось загрузить отчёт.'));
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExportExcel = async () => {
    if (!report || exporting) return;
    setExporting(true);
    try {
      await exportAnalyticsReportExcel(report.id);
    } catch {
      // Ошибка показана в apiFetch
    } finally {
      setExporting(false);
    }
  };

  const handleConfirm = async () => {
    if (!report || !report.canConfirm || confirming) return;

    const accepted = await confirm({
      title: `Подтвердить отчёт #${report.id}?`,
      message: 'После подтверждения данные отчёта попадут в агрегированную аналитику.',
      confirmLabel: 'Подтвердить',
    });
    if (!accepted) return;

    setConfirming(true);
    try {
      await confirmAnalyticsReportApi(report.id);
      toast.success('Отчёт подтверждён.');
      await loadReport();
    } catch {
      // Ошибка показана в apiFetch
    } finally {
      setConfirming(false);
    }
  };

  if (loading || error || !report) {
    return (
      <ReportScreenFallback
        loading={loading}
        error={error}
        loadingLabel="Загрузка отчёта"
        emptyMessage="Отчёт не найден."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <BackLink href="/analytics-reports" title="Назад к списку отчётов" />

      <Widget className="w-full bg-transparent">
        <Widget.Header className="flex h-auto flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Widget.Title>Просмотр отчёта #{report.id}</Widget.Title>
              <ReportStatusChip status={report.status} />
            </div>
            <Widget.Description>
              {report.board?.name ?? '—'} — {report.period?.displayLabel ?? '—'}
              {report.boardVersion ? ` (v${report.boardVersion.versionNumber})` : ''}
            </Widget.Description>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              isDisabled={exporting}
              onPress={() => void handleExportExcel()}
            >
              <ArrowDownToLine className="size-4" />
              {exporting ? 'Выгрузка...' : 'Выгрузить в Excel'}
            </Button>

            {report.canEdit ? (
              <Button
                type="button"
                variant="secondary"
                onPress={() => router.push(`/analytics-reports/${report.id}/fill`)}
              >
                <Pencil className="size-4" />
                Редактировать
              </Button>
            ) : null}

            {report.canConfirm ? (
              <Button
                type="button"
                variant="primary"
                isDisabled={confirming}
                onPress={() => void handleConfirm()}
              >
                <CircleCheck className="size-4" />
                {confirming ? 'Подтверждение...' : 'Подтвердить'}
              </Button>
            ) : null}
          </div>
        </Widget.Header>

        <div className="text-muted mb-4 flex flex-wrap gap-x-6 gap-y-1 text-xs">
          <span>
            Организация:{' '}
            <strong className="text-foreground">{report.organization?.name ?? '—'}</strong>
          </span>
          <span>
            Создал: <strong className="text-foreground">{report.createdBy?.fullName ?? '—'}</strong>
          </span>
          <span>
            Создан:{' '}
            <strong className="text-foreground tabular-nums">
              {formatDateTime(report.createdAt)}
            </strong>
          </span>
          {report.approvedBy ? (
            <span>
              Утвердил:{' '}
              <strong className="text-foreground">
                {report.approvedBy.fullName} ({formatDateTime(report.approvedAt)})
              </strong>
            </span>
          ) : null}
        </div>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          <div className="border-border bg-surface overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-border border-b text-left">
                  <th className="text-muted px-4 py-3 font-semibold">Метрика</th>
                  <th className="text-muted w-28 px-4 py-3 font-semibold">Ед. изм.</th>
                  <th className="text-muted w-64 px-4 py-3 font-semibold">Значение</th>
                </tr>
              </thead>
              <tbody>
                {report.metrics.map((metric) => {
                  const vmId = String(metric.versionMetricId);
                  const displayValue = formatMetricDisplayValue(metric.type, report.values[vmId]);
                  const metricNotes = report.notes[vmId] ?? [];

                  return (
                    <Fragment key={vmId}>
                      <tr className="border-border/70 border-b last:border-b-0">
                        <MetricNameCell metric={metric} />
                        <td className="text-muted px-4 py-3 align-middle">{metric.unit || '—'}</td>
                        <td className="px-4 py-3 align-middle tabular-nums">{displayValue}</td>
                      </tr>

                      {metricNotes.length > 0 ? (
                        <tr className="border-border/70 bg-background/60 border-b">
                          <td
                            colSpan={3}
                            className="py-2.5 pr-4"
                            style={{ paddingLeft: `${16 + metric.depth * 32}px` }}
                          >
                            <MetricNotesView nodes={metricNotes} />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Widget.Content>
      </Widget>
    </div>
  );
}
