'use client';

import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { BackLink } from '@/components/BackLink';
import { toast } from '@/components/Toast';
import type { AnalyticsReportTemplateApiResponse } from '@/types/features/analyticsReports';

import {
  createAnalyticsReport,
  fetchAnalyticsReportTemplate,
  formatReportApiError,
} from './analyticsReportsApi';
import { serializeAllNotes } from './notesTree';
import { ReportMetricsForm } from './ReportMetricsForm';
import { ReportScreenFallback } from './ReportScreenFallback';
import { useReportFormState } from './useReportFormState';

interface ReportCreateViewProps {
  boardId: number;
}

export function ReportCreateView({ boardId }: ReportCreateViewProps) {
  const router = useRouter();
  const [template, setTemplate] = useState<AnalyticsReportTemplateApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const {
    values,
    notes,
    expandedNoteIds,
    resetForm,
    handleValueChange,
    handleNotesChange,
    handleToggleNotes,
  } = useReportFormState(true);

  useEffect(() => {
    if (!Number.isInteger(boardId) || boardId <= 0) {
      setError('Некорректный идентификатор доски.');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchAnalyticsReportTemplate(boardId)
      .then((data) => {
        if (cancelled) return;
        setTemplate(data);
        resetForm();
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(formatReportApiError(e, 'Не удалось загрузить шаблон отчёта.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boardId, resetForm]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!template || saving) return;

    const serializedNotes = serializeAllNotes(notes);
    const hasAnyValue = Object.values(values).some((val) => val.trim() !== '');
    if (!hasAnyValue && Object.keys(serializedNotes).length === 0) {
      toast.error('Введите хотя бы одно значение или описание перед сохранением.');
      return;
    }

    setSaving(true);
    try {
      await createAnalyticsReport({
        boardId: template.board.id,
        values,
        notes: serializedNotes,
      });
      toast.success('Отчёт создан как черновик, значения сохранены.');
      router.push('/analytics-reports');
    } catch {
      // Ошибка показана в apiFetch
    } finally {
      setSaving(false);
    }
  };

  if (loading || error || !template) {
    return (
      <ReportScreenFallback
        loading={loading}
        error={error}
        loadingLabel="Загрузка шаблона отчёта"
        emptyMessage="Не удалось загрузить шаблон отчёта."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <BackLink href="/analytics-reports" title="Назад к списку отчётов" />

      <Widget className="w-full bg-transparent">
        <Widget.Header className="flex items-start px-0 h-auto flex-col gap-1 py-3">
          <Widget.Description>Заполнение отчёта {template.board.name} (v{template.boardVersion.versionNumber})</Widget.Description>
        </Widget.Header>

        <div className="text-muted mb-4 text-sm">
          Организация отчёта:{' '}
          <strong className="text-foreground">{template.ownerOrganization.name}</strong>.{' '}
          Период отчёта:{' '}
          {template.currentPeriod ? (
            <strong className="text-foreground">{template.currentPeriod.displayLabel}</strong>
          ) : (
            <>
              <strong className="text-foreground">{template.currentPeriodLabel}</strong> (будет
              создан автоматически при первом сохранении)
            </>
          )}
          . Отчёт создаётся автоматически за текущий период ({template.board.periodTypeLabel})
          после сохранения.
        </div>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          <form
            noValidate
            onSubmit={(event) => void handleSubmit(event)}
            className="flex flex-col gap-4"
          >
            <ReportMetricsForm
              metrics={template.metrics}
              values={values}
              notes={notes}
              expandedNoteIds={expandedNoteIds}
              canEdit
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
                Отмена
              </Button>
              <Button type="submit" variant="primary" isDisabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить неподтверждённым'}
              </Button>
            </div>
          </form>
        </Widget.Content>
      </Widget>
    </div>
  );
}
