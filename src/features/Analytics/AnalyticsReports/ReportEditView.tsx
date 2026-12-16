'use client';

import { Calendar, Eye, TriangleExclamation } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Label, ListBox, Select } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { BackLink } from '@/components/BackLink';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import type { AnalyticsReportDetailApiResponse } from '@/types/features/analyticsReports';

import {
  changeAnalyticsReportPeriod,
  fetchAnalyticsReportDetail,
  formatReportApiError,
  updateAnalyticsReport,
} from './analyticsReportsApi';
import { serializeAllNotes } from './notesTree';
import { ReportMetricsForm } from './ReportMetricsForm';
import { ReportScreenFallback } from './ReportScreenFallback';
import { ReportStatusChip } from './ReportStatusChip';
import { useReportFormState } from './useReportFormState';

interface ReportEditViewProps {
  reportId: number;
}

export function ReportEditView({ reportId }: ReportEditViewProps) {
  const router = useRouter();
  const confirm = useConfirm();

  const [report, setReport] = useState<AnalyticsReportDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changingPeriod, setChangingPeriod] = useState(false);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');

  const {
    values,
    notes,
    expandedNoteIds,
    resetForm,
    handleValueChange,
    handleNotesChange,
    handleToggleNotes,
  } = useReportFormState(Boolean(report?.canEdit));

  useEffect(() => {
    if (!Number.isInteger(reportId) || reportId <= 0) {
      setError('Некорректный идентификатор отчёта.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchAnalyticsReportDetail(reportId, true)
      .then((data) => {
        if (cancelled) return;
        setReport(data);
        resetForm(data.values, data.notes);
        setSelectedPeriodId(data.period ? String(data.period.id) : '');
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(formatReportApiError(e, 'Не удалось загрузить отчёт.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportId, resetForm]);

  const takenPeriodKeys = useMemo(
    () => (report ? report.availablePeriods.filter((p) => p.isTaken).map((p) => String(p.id)) : []),
    [report],
  );

  const handlePeriodSelectionChange = useCallback((key: Key | null) => {
    if (key !== null) setSelectedPeriodId(String(key));
  }, []);

  const handlePeriodChangeSubmit = async () => {
    if (!report || !selectedPeriodId || changingPeriod) return;

    const nextPeriodId = Number(selectedPeriodId);
    if (!Number.isInteger(nextPeriodId) || nextPeriodId <= 0) return;
    if (report.period?.id === nextPeriodId) return;

    const isConfirmed = report.status === 'confirmed';
    const accepted = await confirm({
      title: 'Изменить период отчёта?',
      message: isConfirmed
        ? 'Отчёт подтверждён — смена периода вызовет пересчёт агрегированной аналитики.'
        : 'Период отчёта будет обновлён без потери введённых значений в форме.',
      confirmLabel: 'Изменить период',
    });
    if (!accepted) return;

    setChangingPeriod(true);
    try {
      const result = await changeAnalyticsReportPeriod(report.id, nextPeriodId);
      setReport((prev) =>
        prev
          ? {
            ...prev,
            period: result.period,
            availablePeriods: result.availablePeriods,
          }
          : prev,
      );
      setSelectedPeriodId(String(result.period.id));
      toast.success(
        result.recalculated
          ? 'Период изменён, агрегированная аналитика пересчитана.'
          : 'Период изменён.',
      );
    } catch {
      // Ошибка показана в apiFetch
    } finally {
      setChangingPeriod(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!report || !report.canEdit || saving) return;

    setSaving(true);
    try {
      const result = await updateAnalyticsReport(report.id, {
        values,
        notes: serializeAllNotes(notes),
      });
      toast.success(
        result.recalculated
          ? 'Отчёт сохранён как черновик, агрегированная аналитика пересчитана.'
          : 'Значения сохранены.',
      );
      router.push('/analytics-reports');
    } catch {
      // Ошибка показана в apiFetch
    } finally {
      setSaving(false);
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

  const isSamePeriod =
    !selectedPeriodId || (report.period !== null && String(report.period.id) === selectedPeriodId);

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <BackLink href="/analytics-reports" title="Назад к списку отчётов" />

      <Widget className="w-full bg-transparent">
        <Widget.Header className="flex h-auto flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Widget.Title>Заполнение отчёта #{report.id}</Widget.Title>
              <ReportStatusChip status={report.status} />
            </div>
            <Widget.Description>
              {report.board?.name ?? '—'} — {report.period?.displayLabel ?? '—'}
              {report.boardVersion ? ` (v${report.boardVersion.versionNumber})` : ''}
              {report.organization ? ` · ${report.organization.name}` : ''}
            </Widget.Description>
          </div>

          <Button
            type="button"
            variant="secondary"
            onPress={() => router.push(`/analytics-reports/${report.id}`)}
          >
            <Eye className="size-4" />
            Просмотр
          </Button>
        </Widget.Header>

        {report.status === 'confirmed' && report.canEdit ? (
          <div
            className="border-warning/40 bg-warning/10 text-foreground mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm"
            role="status"
          >
            <TriangleExclamation className="text-warning mt-0.5 size-4 shrink-0" />
            <span>
              Отчёт подтверждён. После сохранения изменений он будет переведён обратно в статус
              «Черновик», а агрегированная аналитика пересчитана.
            </span>
          </div>
        ) : null}

        {report.canChangePeriod && report.availablePeriods.length > 0 ? (
          <div className="border-border bg-surface mb-4 flex flex-wrap items-end gap-3 rounded-xl border p-4">
            <Select
              className="w-full sm:w-80"
              value={selectedPeriodId || null}
              onChange={handlePeriodSelectionChange}
              aria-label="Период отчёта"
              isDisabled={changingPeriod}
            >
              <Label className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5" />
                Период отчёта
              </Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox disabledKeys={takenPeriodKeys}>
                  {report.availablePeriods.map((period) => {
                    const label = period.isTaken
                      ? `${period.humanLabel} — занято`
                      : period.humanLabel;
                    return (
                      <ListBox.Item key={period.id} id={String(period.id)} textValue={label}>
                        {label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    );
                  })}
                </ListBox>
              </Select.Popover>
            </Select>

            <Button
              type="button"
              variant="secondary"
              isDisabled={isSamePeriod || changingPeriod}
              onPress={() => void handlePeriodChangeSubmit()}
            >
              {changingPeriod ? 'Изменение...' : 'Изменить период'}
            </Button>

            {report.status === 'confirmed' ? (
              <p className="text-muted text-xs">
                Отчёт подтверждён — после смены периода агрегаты пересчитаются.
              </p>
            ) : null}
          </div>
        ) : null}

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          <form
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
            className="flex flex-col gap-4"
          >
            <ReportMetricsForm
              metrics={report.metrics}
              values={values}
              notes={notes}
              expandedNoteIds={expandedNoteIds}
              canEdit={report.canEdit}
              onValueChange={handleValueChange}
              onNotesChange={handleNotesChange}
              onToggleNotes={handleToggleNotes}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                isDisabled={saving}
                onPress={() => router.push('/analytics-reports')}
              >
                Назад к списку
              </Button>

              {report.canEdit ? (
                <Button type="submit" variant="primary" isDisabled={saving}>
                  {saving ? 'Сохранение...' : 'Сохранить неподтверждённым'}
                </Button>
              ) : (
                <span className="text-muted text-sm">Просмотр без редактирования</span>
              )}
            </div>
          </form>
        </Widget.Content>
      </Widget>
    </div>
  );
}
