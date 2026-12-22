'use client';

import { Alert, Button, Checkbox, Chip, Input, Label, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { ClientsDepartmentReportPreviewResponse } from '@/types/features/analyticsReports';

import {
  formatReportApiError,
  generateClientsDepartmentReport,
  previewClientsDepartmentReport,
} from './analyticsReportsApi';

const MAX_WEEKS = 52;

const countFormatter = new Intl.NumberFormat('ru-RU');

function formatCount(value: number): string {
  return countFormatter.format(value).replace(/[\u00A0\u202F]/g, ' ');
}

function getTodayMoscowDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getIsoWeekMondayUtcMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const day = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() - day + 1);
  return dt.getTime();
}

function countIntersectingWeeks(dateFrom: string, dateTo: string): number {
  const startMs = getIsoWeekMondayUtcMs(dateFrom);
  const endMs = getIsoWeekMondayUtcMs(dateTo);
  return Math.round((endMs - startMs) / (7 * 86400 * 1000)) + 1;
}

interface ClientsDepartmentReportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

export function ClientsDepartmentReportModal({
  isOpen,
  onOpenChange,
  onGenerated,
}: ClientsDepartmentReportModalProps) {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState(getTodayMoscowDate);
  const [dateTo, setDateTo] = useState(getTodayMoscowDate);
  const [preview, setPreview] = useState<ClientsDepartmentReportPreviewResponse | null>(null);
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const today = getTodayMoscowDate();
      setDateFrom(today);
      setDateTo(today);
      setPreview(null);
      setConfirmImmediately(true);
      setLoadingPreview(false);
      setSaving(false);
      setError(null);
    }
  }, [isOpen]);

  const busy = loadingPreview || saving;

  const handleFieldChange = (setter: (value: string) => void) => (nextValue: string) => {
    setter(nextValue);
    setPreview(null);
    setError(null);
  };

  const handleLoadPreview = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      setError('Укажите корректные начальную и конечную даты.');
      return;
    }

    if (dateTo < dateFrom) {
      setError('Конечная дата не может быть раньше начальной.');
      return;
    }

    if (getIsoWeekMondayUtcMs(dateTo) > getIsoWeekMondayUtcMs(getTodayMoscowDate())) {
      setError('Нельзя формировать отчёт за будущую неделю.');
      return;
    }

    if (countIntersectingWeeks(dateFrom, dateTo) > MAX_WEEKS) {
      setError(`Слишком большой диапазон (максимум ${MAX_WEEKS} недели за один запрос).`);
      return;
    }

    setLoadingPreview(true);
    setError(null);
    setPreview(null);

    try {
      const response = await previewClientsDepartmentReport({ dateFrom, dateTo });
      setPreview(response);
    } catch (err) {
      setError(formatReportApiError(err, 'Не удалось загрузить заявки на договор.'));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;

    setSaving(true);
    setError(null);

    try {
      const result = await generateClientsDepartmentReport({
        dateFrom: preview.dateFrom,
        dateTo: preview.dateTo,
        confirm: confirmImmediately,
      });

      onOpenChange(false);

      if (result.reports.length === 1) {
        const only = result.reports[0]!;
        toast.success(
          only.overwritten
            ? `Отчёт #${only.id} перезаписан.`
            : `Отчёт #${only.id} создан.`,
        );
        router.push(`/analytics-reports/${only.id}`);
      } else {
        toast.success(
          `Готово: создано ${result.createdCount}, перезаписано ${result.overwrittenCount}.`,
        );
        onGenerated?.();
      }
    } catch (err) {
      setError(formatReportApiError(err, 'Не удалось сохранить отчёты.'));
    } finally {
      setSaving(false);
    }
  };

  const weeksCount = preview?.weeks.length ?? 0;
  const existingReports = preview?.weeks.filter((w) => w.existingReport !== null) ?? [];
  const overwrittenCount = existingReports.length;
  const newCount = weeksCount - overwrittenCount;

  const saveLabel = weeksCount === 1
    ? (overwrittenCount > 0 ? 'Перезаписать отчёт' : 'Создать отчёт')
    : `Сформировать отчёты (${weeksCount})`;

  const grandTotal = preview?.weeks.reduce((acc, w) => acc + w.total, 0) ?? 0;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-[95vw] xl:max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новый отчёт Абонотдела</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Количество заявок на договор из don_snab за каждую ISO-неделю Пн–Вс (Europe/Moscow) с
              разбивкой по филиалам (максимум
              {' '}
              {MAX_WEEKS}
              {' '}
              недели).
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="clients-dept-report-date-from">Дата начала</Label>
                <Input
                  id="clients-dept-report-date-from"
                  type="date"
                  variant="secondary"
                  value={dateFrom}
                  disabled={busy}
                  onChange={(event) => handleFieldChange(setDateFrom)(event.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="clients-dept-report-date-to">Дата окончания</Label>
                <Input
                  id="clients-dept-report-date-to"
                  type="date"
                  variant="secondary"
                  value={dateTo}
                  disabled={busy}
                  onChange={(event) => handleFieldChange(setDateTo)(event.target.value)}
                />
              </div>

              <Button
                type="button"
                variant={preview ? 'secondary' : 'primary'}
                isDisabled={busy}
                className="sm:justify-self-start"
                onPress={() => void handleLoadPreview()}
              >
                {loadingPreview ? <Spinner size="sm" color="current" /> : null}
                Загрузить заявки
              </Button>
            </div>

            <p className="text-muted -mt-2 text-xs">
              Если обе даты попадают в одну ISO-неделю, формируется 1 отчёт.
            </p>

            {error ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Ошибка</Alert.Title>
                  <Alert.Description>{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {loadingPreview ? (
              <div className="flex items-center justify-center gap-2 py-8">
                <Spinner aria-label="Загрузка заявок на договор" color="accent" size="md" />
                <span className="text-muted text-sm">Загрузка заявок на договор...</span>
              </div>
            ) : null}

            {preview ? (
              <div className="flex flex-col gap-3">
                <div className="text-sm">
                  <span className="text-muted">Найдено недель: </span>
                  <span className="font-medium tabular-nums">{weeksCount}</span>
                  <span className="text-muted"> (новых: </span>
                  <span className="font-medium tabular-nums">{newCount}</span>
                  <span className="text-muted">, к перезаписи: </span>
                  <span className="font-medium tabular-nums">{overwrittenCount}</span>
                  <span className="text-muted">)</span>
                </div>

                {overwrittenCount > 0 ? (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>
                        {overwrittenCount === 1
                          ? 'Отчёт за эту неделю уже существует'
                          : `Будут перезаписаны существующие отчёты (${overwrittenCount})`}
                      </Alert.Title>
                      <Alert.Description>
                        При сохранении следующие отчёты будут полностью перезаписаны:
                        {' '}
                        {existingReports
                          .map((w) => `#${w.existingReport!.id} (${w.existingReport!.statusLabel}, ${w.period.humanLabel})`)
                          .join('; ')}
                        .
                      </Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}

                {preview.warnings.length > 0 ? (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Title>Предупреждения</Alert.Title>
                      <ul className="mt-1 list-inside list-disc space-y-0.5 text-sm">
                        {preview.warnings.map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                      </ul>
                    </Alert.Content>
                  </Alert>
                ) : null}

                <div className="border-border bg-surface max-h-[55vh] overflow-auto rounded-xl border">
                  <table className="w-full min-w-[960px] border-collapse text-sm">
                    <thead className="bg-surface sticky top-0 z-10">
                      <tr className="border-border border-b text-left">
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Неделя
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Всего
                        </th>
                        {preview.branches.map((branch) => (
                          <th
                            key={branch.metricKey}
                            className="text-muted px-3 py-2.5 text-right font-semibold"
                          >
                            {branch.label}
                          </th>
                        ))}
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Статус
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.weeks.map((week) => (
                        <tr
                          key={week.period.startDate}
                          className="border-border/70 hover:bg-default/15 border-b"
                        >
                          <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                            {week.period.humanLabel}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                            {formatCount(week.total)}
                          </td>
                          {preview.branches.map((branch) => (
                            <td
                              key={branch.metricKey}
                              className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap"
                            >
                              {formatCount(week.byBranch[branch.metricKey] ?? 0)}
                            </td>
                          ))}
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {week.existingReport ? (
                              <Chip size="sm" color="warning" variant="soft">
                                <Chip.Label>
                                  Перезапись #{week.existingReport.id}
                                </Chip.Label>
                              </Chip>
                            ) : (
                              <Chip size="sm" color="accent" variant="soft">
                                <Chip.Label>Новый</Chip.Label>
                              </Chip>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {weeksCount > 1 ? (
                      <tfoot>
                        <tr className="bg-default/20 border-border border-t font-semibold">
                          <td className="px-3 py-2.5 whitespace-nowrap">Итого</td>
                          <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                            {formatCount(grandTotal)}
                          </td>
                          {preview.branches.map((branch) => {
                            const branchTotal = preview.weeks.reduce(
                              (acc, w) => acc + (w.byBranch[branch.metricKey] ?? 0),
                              0,
                            );
                            return (
                              <td
                                key={branch.metricKey}
                                className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap"
                              >
                                {formatCount(branchTotal)}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2.5" />
                        </tr>
                      </tfoot>
                    ) : null}
                  </table>
                </div>

                <Checkbox
                  isSelected={confirmImmediately}
                  isDisabled={saving}
                  onChange={setConfirmImmediately}
                >
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="text-sm">
                      {weeksCount === 1
                        ? 'Сразу подтвердить отчёт'
                        : 'Сразу подтвердить все отчёты'}
                    </span>
                  </Checkbox.Content>
                </Checkbox>
              </div>
            ) : null}
          </Modal.Body>
          <Modal.Footer>
            <Button
              type="button"
              variant="secondary"
              isDisabled={saving}
              onPress={() => onOpenChange(false)}
            >
              Закрыть
            </Button>
            {preview ? (
              <Button
                type="button"
                variant={overwrittenCount > 0 ? 'danger' : 'primary'}
                isDisabled={busy}
                onPress={() => void handleSave()}
              >
                {saving ? <Spinner size="sm" color="current" /> : null}
                {saveLabel}
              </Button>
            ) : null}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
