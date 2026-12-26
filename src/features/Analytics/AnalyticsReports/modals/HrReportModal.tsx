'use client';

import { Alert, Button, Checkbox, Chip, Input, Label, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type {
  HrReportPreviewBranch,
  HrReportPreviewResponse,
  HrReportPreviewWeek,
} from '@/types/features/analyticsReports';

import {
  formatReportApiError,
  generateHrReport,
  previewHrReport,
} from '../analyticsReportsApi';
import { ReportDiffValue } from '../components/ReportDiffValue';
import {
  formatReportCount as formatCount,
  getExistingMetricValue,
  getFooterPreviousTotal,
  getTodayMoscowDate,
  MAX_REPORT_WEEKS,
  validateWeeklyDateRange,
} from '../utils/reportModalUtils';

interface HrReportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

type HrSectionKey = 'staffActual' | 'hired' | 'fired';

const SECTIONS: readonly { key: HrSectionKey; metricPrefix: string; title: string; showFooterSum: boolean }[] = [
  { key: 'staffActual', metricPrefix: 'hr_staff_actual', title: 'Всего (на конец недели)', showFooterSum: false },
  { key: 'hired', metricPrefix: 'hr_hired', title: 'Принято за неделю', showFooterSum: true },
  { key: 'fired', metricPrefix: 'hr_fired', title: 'Уволено за неделю', showFooterSum: true },
];

interface HrSectionTableProps {
  title: string;
  sectionKey: HrSectionKey;
  metricPrefix: string;
  showFooterSum: boolean;
  branches: HrReportPreviewBranch[];
  weeks: HrReportPreviewWeek[];
}

function HrSectionTable({
  title,
  sectionKey,
  metricPrefix,
  showFooterSum,
  branches,
  weeks,
}: HrSectionTableProps) {
  const weeksCount = weeks.length;
  const grandTotal = weeks.reduce((acc, w) => acc + w[sectionKey].total, 0);

  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="border-border bg-surface overflow-auto rounded-xl border">
        <table className="w-full min-w-[960px] border-collapse text-sm">
          <thead className="bg-surface sticky top-0 z-10">
            <tr className="border-border border-b text-left">
              <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                Неделя
              </th>
              <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                Всего
              </th>
              {branches.map((branch) => (
                <th
                  key={branch.slug}
                  className="text-muted px-3 py-2 text-right font-semibold"
                >
                  {branch.label}
                </th>
              ))}
              <th className="text-muted px-3 py-2 font-semibold whitespace-nowrap">
                Статус
              </th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => {
              const section = week[sectionKey];
              return (
                <tr
                  key={week.period.startDate}
                  className="border-border/70 hover:bg-default/15 border-b"
                >
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    {week.period.humanLabel}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap">
                    <ReportDiffValue
                      value={section.total}
                      previousValue={getExistingMetricValue(week.existingReport, `${metricPrefix}_total`)}
                      format={formatCount}
                    />
                  </td>
                  {branches.map((branch) => (
                    <td
                      key={branch.slug}
                      className="px-3 py-2 text-right tabular-nums whitespace-nowrap"
                    >
                      <ReportDiffValue
                        value={section.byBranch[branch.slug] ?? 0}
                        previousValue={getExistingMetricValue(week.existingReport, `${metricPrefix}_${branch.slug}`)}
                        format={formatCount}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2 whitespace-nowrap">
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
              );
            })}
          </tbody>
          {showFooterSum && weeksCount > 1 ? (
            <tfoot>
              <tr className="bg-default/20 border-border border-t font-semibold">
                <td className="px-3 py-2 whitespace-nowrap">Итого</td>
                <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                  <ReportDiffValue
                    value={grandTotal}
                    previousValue={getFooterPreviousTotal(
                      weeks,
                      (w) => w[sectionKey].total,
                      `${metricPrefix}_total`,
                    )}
                    format={formatCount}
                  />
                </td>
                {branches.map((branch) => {
                  const branchTotal = weeks.reduce(
                    (acc, w) => acc + (w[sectionKey].byBranch[branch.slug] ?? 0),
                    0,
                  );
                  return (
                    <td
                      key={branch.slug}
                      className="px-3 py-2 text-right tabular-nums whitespace-nowrap"
                    >
                      <ReportDiffValue
                        value={branchTotal}
                        previousValue={getFooterPreviousTotal(
                          weeks,
                          (w) => w[sectionKey].byBranch[branch.slug] ?? 0,
                          `${metricPrefix}_${branch.slug}`,
                        )}
                        format={formatCount}
                      />
                    </td>
                  );
                })}
                <td className="px-3 py-2" />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </div>
  );
}

export function HrReportModal({
  isOpen,
  onOpenChange,
  onGenerated,
}: HrReportModalProps) {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState(getTodayMoscowDate);
  const [dateTo, setDateTo] = useState(getTodayMoscowDate);
  const [preview, setPreview] = useState<HrReportPreviewResponse | null>(null);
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
    const dateError = validateWeeklyDateRange(dateFrom, dateTo);
    if (dateError) {
      setError(dateError);
      return;
    }

    setLoadingPreview(true);
    setError(null);
    setPreview(null);

    try {
      const response = await previewHrReport({ dateFrom, dateTo });
      setPreview(response);
    } catch (err) {
      setError(formatReportApiError(err, 'Не удалось рассчитать показатели кадров.'));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;

    setSaving(true);
    setError(null);

    try {
      const result = await generateHrReport({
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

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-[95vw] xl:max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новый отчёт Кадров</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Расчёт по текущей базе пользователей (даты приёма и увольнения, без удалённых и
              сторонних организаций) за каждую ISO-неделю Пн–Вс (Europe/Moscow) с разбивкой по
              филиалам (максимум
              {' '}
              {MAX_REPORT_WEEKS}
              {' '}
              недели).
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hr-report-date-from">Дата начала</Label>
                <Input
                  id="hr-report-date-from"
                  type="date"
                  variant="secondary"
                  value={dateFrom}
                  disabled={busy}
                  onChange={(event) => handleFieldChange(setDateFrom)(event.target.value)}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hr-report-date-to">Дата окончания</Label>
                <Input
                  id="hr-report-date-to"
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
                Рассчитать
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
                <Spinner aria-label="Расчёт показателей кадров" color="accent" size="md" />
                <span className="text-muted text-sm">Расчёт показателей кадров...</span>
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

                <div className="flex max-h-[55vh] flex-col gap-4 overflow-auto pr-1">
                  {SECTIONS.map((section) => (
                    <HrSectionTable
                      key={section.key}
                      title={section.title}
                      sectionKey={section.key}
                      metricPrefix={section.metricPrefix}
                      showFooterSum={section.showFooterSum}
                      branches={preview.branches}
                      weeks={preview.weeks}
                    />
                  ))}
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
