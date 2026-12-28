'use client';

import { ChevronDown, ChevronRight } from '@gravity-ui/icons';
import { Alert, Button, Checkbox, Chip, Input, Label, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import type {
  BulkReportExistingReport,
  CitizenAppealsReportPreviewResponse,
  CitizenAppealsReportPreviewSection,
  CitizenAppealsReportSectionKey,
} from '@/types/features/analyticsReports';

import {
  formatReportApiError,
  generateCitizenAppealsReport,
  previewCitizenAppealsReport,
} from '../analyticsReportsApi';
import { ReportDiffValue } from '../components/ReportDiffValue';
import {
  formatReportCount as formatCount,
  getExistingMetricValue,
  getFooterPreviousTotal,
  getTodayMoscowDate,
  validateWeeklyDateRange,
} from '../utils/reportModalUtils';

const MAX_CITIZEN_APPEALS_REPORT_DAYS = 31;

interface BreakdownRowMeta {
  slug: string;
  label: string;
  note: string | null;
}

const SECTION_CONFIGS: ReadonlyArray<{
  key: CitizenAppealsReportSectionKey;
  metricPrefix: string;
  checkboxLabel: string;
  columnLabel: string;
  tableTitle: string;
  rowSource: 'publicRequests' | 'voicemail' | 'calls';
}> = [
  {
    key: 'publicRequests',
    metricPrefix: 'citizen_appeal_public_request',
    checkboxLabel: 'Обращения граждан (don_snab)',
    columnLabel: 'Обращения',
    tableTitle: 'Обращения граждан (don_snab)',
    rowSource: 'publicRequests',
  },
  {
    key: 'voicemail',
    metricPrefix: 'citizen_appeal_voicemail',
    checkboxLabel: 'Голосовые сообщения (все)',
    columnLabel: 'Голосовые (все)',
    tableTitle: 'Голосовые сообщения (все статусы)',
    rowSource: 'voicemail',
  },
  {
    key: 'voicemailUnprocessed',
    metricPrefix: 'citizen_appeal_voicemail_unprocessed',
    checkboxLabel: 'Необработанные голосовые (Новое)',
    columnLabel: 'Необработанные (Новое)',
    tableTitle: 'Необработанные голосовые (Новое)',
    rowSource: 'voicemail',
  },
  {
    key: 'calls',
    metricPrefix: 'citizen_appeal_calls',
    checkboxLabel: 'Звонки (все)',
    columnLabel: 'Звонки (все)',
    tableTitle: 'Всего звонков (FreePBX)',
    rowSource: 'calls',
  },
  {
    key: 'callsUnanswered',
    metricPrefix: 'citizen_appeal_calls_unanswered',
    checkboxLabel: 'Неотвеченные звонки',
    columnLabel: 'Неотвеченные',
    tableTitle: 'Неотвечено звонков (FreePBX)',
    rowSource: 'calls',
  },
];

const ALL_SECTIONS_SELECTED: Record<CitizenAppealsReportSectionKey, boolean> = {
  publicRequests: true,
  voicemail: true,
  voicemailUnprocessed: true,
  calls: true,
  callsUnanswered: true,
};

function resolveRowsForSource(
  preview: CitizenAppealsReportPreviewResponse,
  source: 'publicRequests' | 'voicemail' | 'calls',
): BreakdownRowMeta[] {
  if (source === 'calls') {
    return (preview.callBranches ?? []).map((b) => ({
      slug: b.slug,
      label: b.label,
      note: b.note || null,
    }));
  }
  return preview.branches.map((b) => ({
    slug: b.slug,
    label: b.label,
    note: source === 'publicRequests' ? b.publicRequestNote : b.voicemailNote,
  }));
}

interface SectionBreakdownTableProps {
  title: string;
  metricPrefix: string;
  rows: BreakdownRowMeta[];
  section: CitizenAppealsReportPreviewSection;
  existingReport: BulkReportExistingReport | null;
}

function SectionBreakdownTable({
  title,
  metricPrefix,
  rows,
  section,
  existingReport,
}: SectionBreakdownTableProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-foreground text-xs font-semibold">{title}</div>
      <div className="border-border bg-surface overflow-x-auto rounded-lg border">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-border border-b text-left">
              <th className="text-muted px-3 py-2 font-semibold">Подразделение</th>
              <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                Кол-во
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((branch) => {
              const count = section.byBranch[branch.slug] ?? 0;
              const breakdown = section.breakdown?.[branch.slug];
              const nonZeroBreakdown = breakdown?.filter((item) => item.count > 0) ?? [];

              return (
                <tr key={branch.slug} className="border-border/60 border-b">
                  <td className="px-3 py-1.5">
                    <div className="font-medium">{branch.label}</div>
                    {branch.note ? (
                      <div className="text-muted/80 text-[11px]">{branch.note}</div>
                    ) : null}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <div className="font-semibold whitespace-nowrap">
                      <ReportDiffValue
                        value={count}
                        previousValue={getExistingMetricValue(existingReport, `${metricPrefix}_${branch.slug}`)}
                        format={formatCount}
                      />
                    </div>
                    {nonZeroBreakdown.length > 0 ? (
                      <div className="text-muted mt-0.5 text-[11px] leading-tight">
                        {nonZeroBreakdown
                          .map((item) => `${item.label}: ${formatCount(item.count)}`)
                          .join(' · ')}
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-default/20 border-border border-t font-semibold">
              <td className="px-3 py-2">Итого</td>
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                <ReportDiffValue
                  value={section.total}
                  previousValue={getExistingMetricValue(existingReport, `${metricPrefix}_total`)}
                  format={formatCount}
                />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

interface CitizenAppealsReportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

export function CitizenAppealsReportModal({
  isOpen,
  onOpenChange,
  onGenerated,
}: CitizenAppealsReportModalProps) {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState(getTodayMoscowDate);
  const [dateTo, setDateTo] = useState(getTodayMoscowDate);
  const [selectedSections, setSelectedSections] = useState<Record<CitizenAppealsReportSectionKey, boolean>>(
    () => ({ ...ALL_SECTIONS_SELECTED }),
  );
  const [preview, setPreview] = useState<CitizenAppealsReportPreviewResponse | null>(null);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewRequestIdRef = useRef(0);

  useEffect(() => {
    previewRequestIdRef.current += 1;
    if (isOpen) {
      const today = getTodayMoscowDate();
      setDateFrom(today);
      setDateTo(today);
      setSelectedSections({ ...ALL_SECTIONS_SELECTED });
      setPreview(null);
      setExpandedWeeks({});
      setConfirmImmediately(true);
      setLoadingPreview(false);
      setSaving(false);
      setError(null);
    }
  }, [isOpen]);

  const busy = loadingPreview || saving;

  const activeSections = SECTION_CONFIGS
    .filter(({ key }) => selectedSections[key])
    .map(({ key }) => key);

  const resetPreview = () => {
    previewRequestIdRef.current += 1;
    setPreview(null);
    setExpandedWeeks({});
    setError(null);
  };

  const handleFieldChange = (setter: (value: string) => void) => (nextValue: string) => {
    setter(nextValue);
    resetPreview();
  };

  const handleSectionToggle = (key: CitizenAppealsReportSectionKey) => (checked: boolean) => {
    setSelectedSections((prev) => ({ ...prev, [key]: checked }));
    resetPreview();
  };

  const toggleWeek = (startDate: string) => {
    setExpandedWeeks((prev) => ({ ...prev, [startDate]: !prev[startDate] }));
  };

  const handleLoadPreview = async () => {
    const dateError = validateWeeklyDateRange(dateFrom, dateTo, {
      maxDays: MAX_CITIZEN_APPEALS_REPORT_DAYS,
    });
    if (dateError) {
      setError(dateError);
      return;
    }

    if (activeSections.length === 0) {
      setError('Выберите хотя бы один раздел данных для загрузки.');
      return;
    }

    const requestId = ++previewRequestIdRef.current;
    setLoadingPreview(true);
    setError(null);
    setPreview(null);
    setExpandedWeeks({});

    try {
      const response = await previewCitizenAppealsReport({
        dateFrom,
        dateTo,
        sections: activeSections,
      });
      if (requestId !== previewRequestIdRef.current) return;
      setPreview(response);
      if (response.weeks.length === 1) {
        setExpandedWeeks({ [response.weeks[0]!.period.startDate]: true });
      }
    } catch (err) {
      if (requestId !== previewRequestIdRef.current) return;
      setError(formatReportApiError(err, 'Не удалось загрузить данные по обращениям.'));
    } finally {
      if (requestId === previewRequestIdRef.current) {
        setLoadingPreview(false);
      }
    }
  };

  const handleSave = async () => {
    if (!preview) return;

    setSaving(true);
    setError(null);

    const isPartial = preview.sections.length < SECTION_CONFIGS.length;

    try {
      const result = await generateCitizenAppealsReport({
        dateFrom: preview.dateFrom,
        dateTo: preview.dateTo,
        sections: preview.sections,
        confirm: confirmImmediately,
      });

      onOpenChange(false);

      if (result.reports.length === 1) {
        const only = result.reports[0]!;
        const actionText = only.overwritten
          ? (isPartial ? 'обновлён' : 'перезаписан')
          : 'создан';
        toast.success(`Отчёт #${only.id} ${actionText}.`);
        router.push(`/analytics-reports/${only.id}`);
      } else {
        const existingVerb = isPartial ? 'обновлено' : 'перезаписано';
        toast.success(
          `Готово: создано ${result.createdCount}, ${existingVerb} ${result.overwrittenCount}.`,
        );
        onGenerated?.();
      }
    } catch (err) {
      setError(formatReportApiError(err, 'Не удалось сохранить отчёты.'));
    } finally {
      setSaving(false);
    }
  };

  const previewSectionConfigs = preview
    ? SECTION_CONFIGS.filter(({ key }) => preview.sections.includes(key))
    : [];
  const isPartialPreview = preview !== null && preview.sections.length < SECTION_CONFIGS.length;
  const weeksCount = preview?.weeks.length ?? 0;
  const existingReports = preview?.weeks.filter((w) => w.existingReport !== null) ?? [];
  const overwrittenCount = existingReports.length;
  const newCount = weeksCount - overwrittenCount;

  const saveLabel = weeksCount === 1
    ? (overwrittenCount > 0 ? (isPartialPreview ? 'Обновить отчёт' : 'Перезаписать отчёт') : 'Создать отчёт')
    : `Сформировать отчёты (${weeksCount})`;

  const detailGridClass = previewSectionConfigs.length === 1
    ? 'grid grid-cols-1 gap-4'
    : previewSectionConfigs.length === 2
      ? 'grid grid-cols-1 gap-4 lg:grid-cols-2'
      : 'grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3';

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-[95vw] xl:max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Новый отчёт Обращений</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Выберите период (максимум {MAX_CITIZEN_APPEALS_REPORT_DAYS} день) и разделы данных за
              каждую ISO-неделю Пн–Вс (Europe/Moscow). При выборе части разделов в существующих
              отчётах обновляются только они.
            </p>

            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="citizen-appeals-report-date-from">Дата начала</Label>
                  <Input
                    id="citizen-appeals-report-date-from"
                    type="date"
                    variant="secondary"
                    value={dateFrom}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setDateFrom)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="citizen-appeals-report-date-to">Дата окончания</Label>
                  <Input
                    id="citizen-appeals-report-date-to"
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
                  isDisabled={busy || activeSections.length === 0}
                  className="sm:justify-self-start"
                  onPress={() => void handleLoadPreview()}
                >
                  {loadingPreview ? <Spinner size="sm" color="current" /> : null}
                  Загрузить данные
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {SECTION_CONFIGS.map(({ key, checkboxLabel }) => (
                  <Checkbox
                    key={key}
                    isSelected={selectedSections[key]}
                    isDisabled={busy}
                    onChange={handleSectionToggle(key)}
                  >
                    <Checkbox.Content>
                      <Checkbox.Control>
                        <Checkbox.Indicator />
                      </Checkbox.Control>
                      <span className="text-sm">{checkboxLabel}</span>
                    </Checkbox.Content>
                  </Checkbox>
                ))}
              </div>
            </div>

            <p className="text-muted -mt-2 text-xs">
              Если обе даты попадают в одну ISO-неделю, формируется 1 отчёт. В обращениях Макеевский
              филиал включает Ясиноватую, Шахтёрский — Амвросиевку и Торез. В голосовой почте ящики
              группируются по сотням (800+ → Макеевский, 700+ → Шахтёрский), ящики 051 и 082
              пропускаются. В звонках (FreePBX) Макеевский филиал объединяет 251 и 851 (Ясиноватая),
              дополнительно учитываются Отдел обращений (100) и Абонентский отдел (099). Разбивка
              сохраняется в пояснениях.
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
                <Spinner aria-label="Загрузка данных" color="accent" size="md" />
                <span className="text-muted text-sm">Загрузка данных...</span>
              </div>
            ) : null}

            {preview ? (
              <div className="flex flex-col gap-3">
                <div className="text-sm">
                  <span className="text-muted">Найдено недель: </span>
                  <span className="font-medium tabular-nums">{weeksCount}</span>
                  <span className="text-muted"> (новых: </span>
                  <span className="font-medium tabular-nums">{newCount}</span>
                  <span className="text-muted">
                    {isPartialPreview ? ', к обновлению: ' : ', к перезаписи: '}
                  </span>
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
                          : isPartialPreview
                            ? `Будут обновлены существующие отчёты (${overwrittenCount})`
                            : `Будут перезаписаны существующие отчёты (${overwrittenCount})`}
                      </Alert.Title>
                      <Alert.Description>
                        {isPartialPreview
                          ? 'При сохранении в следующих отчётах будут обновлены только выбранные разделы (остальные метрики сохранятся): '
                          : 'При сохранении следующие отчёты будут полностью перезаписаны: '}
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
                  <table className="w-full min-w-[540px] border-collapse text-sm">
                    <thead className="bg-surface sticky top-0 z-10">
                      <tr className="border-border border-b text-left">
                        <th className="w-9 px-2 py-2.5" aria-label="Развернуть" />
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Неделя
                        </th>
                        {previewSectionConfigs.map(({ key, columnLabel }) => (
                          <th
                            key={key}
                            className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap"
                          >
                            {columnLabel}
                          </th>
                        ))}
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Статус
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.weeks.map((week) => {
                        const key = week.period.startDate;
                        const isExpanded = Boolean(expandedWeeks[key]);

                        return (
                          <Fragment key={key}>
                            <tr
                              className="border-border/70 hover:bg-default/15 cursor-pointer border-b"
                              onClick={() => toggleWeek(key)}
                            >
                              <td className="px-2 py-2.5 text-center">
                                {isExpanded
                                  ? <ChevronDown className="text-muted inline size-3.5" />
                                  : <ChevronRight className="text-muted inline size-3.5" />}
                              </td>
                              <td className="px-3 py-2.5 font-medium whitespace-nowrap">
                                {week.period.humanLabel}
                              </td>
                              {previewSectionConfigs.map(({ key: sectionKey, metricPrefix }) => (
                                <td
                                  key={sectionKey}
                                  className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap"
                                >
                                  <ReportDiffValue
                                    value={week[sectionKey]?.total ?? 0}
                                    previousValue={getExistingMetricValue(week.existingReport, `${metricPrefix}_total`)}
                                    format={formatCount}
                                  />
                                </td>
                              ))}
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                {week.existingReport ? (
                                  <Chip size="sm" color="warning" variant="soft">
                                    <Chip.Label>
                                      {isPartialPreview ? 'Обновление' : 'Перезапись'}
                                      {' '}
                                      #{week.existingReport.id}
                                    </Chip.Label>
                                  </Chip>
                                ) : (
                                  <Chip size="sm" color="accent" variant="soft">
                                    <Chip.Label>Новый</Chip.Label>
                                  </Chip>
                                )}
                              </td>
                            </tr>

                            {isExpanded ? (
                              <tr className="border-border/70 bg-background/60 border-b">
                                <td colSpan={3 + previewSectionConfigs.length} className="p-3">
                                  <div className={detailGridClass}>
                                    {previewSectionConfigs.map(({ key: sectionKey, metricPrefix, tableTitle, rowSource }) => {
                                      const section = week[sectionKey];
                                      if (!section) return null;
                                      return (
                                        <SectionBreakdownTable
                                          key={sectionKey}
                                          title={tableTitle}
                                          metricPrefix={metricPrefix}
                                          rows={resolveRowsForSource(preview, rowSource)}
                                          section={section}
                                          existingReport={week.existingReport}
                                        />
                                      );
                                    })}
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                    {weeksCount > 1 ? (
                      <tfoot>
                        <tr className="bg-default/20 border-border border-t font-semibold">
                          <td className="px-2 py-2.5" />
                          <td className="px-3 py-2.5 whitespace-nowrap">Итого</td>
                          {previewSectionConfigs.map(({ key: sectionKey, metricPrefix }) => {
                            const sectionTotal = preview.weeks.reduce(
                              (acc, w) => acc + (w[sectionKey]?.total ?? 0),
                              0,
                            );
                            return (
                              <td
                                key={sectionKey}
                                className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap"
                              >
                                <ReportDiffValue
                                  value={sectionTotal}
                                  previousValue={getFooterPreviousTotal(
                                    preview.weeks,
                                    (w) => w[sectionKey]?.total ?? 0,
                                    `${metricPrefix}_total`,
                                  )}
                                  format={formatCount}
                                />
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
                variant={overwrittenCount > 0 && !isPartialPreview ? 'danger' : 'primary'}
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
