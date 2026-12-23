'use client';

import { ChevronDown, ChevronRight } from '@gravity-ui/icons';
import { Alert, Button, Checkbox, Chip, Input, Label, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type {
  BuhReportPreviewAccount,
  BuhReportPreviewSection,
  MechanicsReportPreviewResponse,
} from '@/types/features/analyticsReports';

import {
  formatReportApiError,
  generateMechanicsReport,
  previewMechanicsReport,
} from './analyticsReportsApi';
import {
  getTodayMoscowDate,
  MAX_REPORT_WEEKS,
  validateWeeklyDateRange,
} from './reportModalUtils';

const DEFAULT_FUEL_ACCOUNTS_INPUT = '10.03.1, 10.3С.1';
const DEFAULT_LUBRICANTS_ACCOUNTS_INPUT = '10.03.3, 10.3С.3';

const amountFormatter = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatAmount(value: number): string {
  return amountFormatter.format(value).replace(/[\u00A0\u202F]/g, ' ');
}

function parseAccountsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(/[\s,;]+/)) {
    const code = part.trim();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    result.push(code);
  }

  return result;
}

interface SectionBreakdownTableProps {
  title: string;
  accounts: BuhReportPreviewAccount[];
  section: BuhReportPreviewSection;
}

function SectionBreakdownTable({ title, accounts, section }: SectionBreakdownTableProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-foreground text-xs font-semibold">{title}</div>
      <div className="border-border bg-surface overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[400px] border-collapse text-xs">
          <thead>
            <tr className="border-border border-b text-left">
              <th className="text-muted px-3 py-2 font-semibold">Филиал</th>
              {accounts.map((account) => (
                <th
                  key={account.code}
                  className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap"
                  title={account.name || undefined}
                >
                  {account.code}
                </th>
              ))}
              <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                Итого
              </th>
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row) => (
              <tr key={row.metricKey} className="border-border/60 border-b">
                <td className="px-3 py-1.5 font-medium">{row.label}</td>
                {accounts.map((account) => {
                  const amount = row.byAccount[account.code] ?? 0;
                  return (
                    <td
                      key={account.code}
                      className={`px-3 py-1.5 text-right tabular-nums whitespace-nowrap ${
                        amount < 0 ? 'text-danger font-medium' : ''
                      }`}
                    >
                      {formatAmount(amount)}
                    </td>
                  );
                })}
                <td
                  className={`px-3 py-1.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                    row.total < 0 ? 'text-danger' : ''
                  }`}
                >
                  {formatAmount(row.total)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-default/20 border-border border-t font-semibold">
              <td className="px-3 py-2">Итого</td>
              {accounts.map((account) => {
                const total = section.accountTotals[account.code] ?? 0;
                return (
                  <td
                    key={account.code}
                    className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                      total < 0 ? 'text-danger' : ''
                    }`}
                  >
                    {formatAmount(total)}
                  </td>
                );
              })}
              <td
                className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                  section.grandTotal < 0 ? 'text-danger' : ''
                }`}
              >
                {formatAmount(section.grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

interface MechanicsReportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

export function MechanicsReportModal({ isOpen, onOpenChange, onGenerated }: MechanicsReportModalProps) {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState(getTodayMoscowDate);
  const [dateTo, setDateTo] = useState(getTodayMoscowDate);
  const [fuelAccountsInput, setFuelAccountsInput] = useState(DEFAULT_FUEL_ACCOUNTS_INPUT);
  const [lubricantsAccountsInput, setLubricantsAccountsInput] = useState(DEFAULT_LUBRICANTS_ACCOUNTS_INPUT);
  const [preview, setPreview] = useState<MechanicsReportPreviewResponse | null>(null);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});
  const [confirmImmediately, setConfirmImmediately] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const today = getTodayMoscowDate();
      setDateFrom(today);
      setDateTo(today);
      setFuelAccountsInput(DEFAULT_FUEL_ACCOUNTS_INPUT);
      setLubricantsAccountsInput(DEFAULT_LUBRICANTS_ACCOUNTS_INPUT);
      setPreview(null);
      setExpandedWeeks({});
      setConfirmImmediately(true);
      setLoadingPreview(false);
      setSaving(false);
      setError(null);
    }
  }, [isOpen]);

  const busy = loadingPreview || saving;

  const resetPreview = () => {
    setPreview(null);
    setExpandedWeeks({});
    setError(null);
  };

  const handleFieldChange = (setter: (value: string) => void) => (nextValue: string) => {
    setter(nextValue);
    resetPreview();
  };

  const toggleWeek = (startDate: string) => {
    setExpandedWeeks((prev) => ({ ...prev, [startDate]: !prev[startDate] }));
  };

  const handleLoadPreview = async () => {
    const dateError = validateWeeklyDateRange(dateFrom, dateTo);
    if (dateError) {
      setError(dateError);
      return;
    }

    const fuelAccounts = parseAccountsInput(fuelAccountsInput);
    if (fuelAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта расходов на топливо.');
      return;
    }

    const lubricantsAccounts = parseAccountsInput(lubricantsAccountsInput);
    if (lubricantsAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта расходов на ГСМ.');
      return;
    }

    setLoadingPreview(true);
    setError(null);
    setPreview(null);
    setExpandedWeeks({});

    try {
      const response = await previewMechanicsReport({
        dateFrom,
        dateTo,
        fuelAccounts,
        lubricantsAccounts,
      });
      setPreview(response);
      if (response.weeks.length === 1) {
        setExpandedWeeks({ [response.weeks[0]!.period.startDate]: true });
      }
    } catch (err) {
      setError(formatReportApiError(err, 'Не удалось загрузить данные из 1С.'));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSave = async () => {
    if (!preview) return;

    setSaving(true);
    setError(null);

    try {
      const result = await generateMechanicsReport({
        dateFrom: preview.dateFrom,
        dateTo: preview.dateTo,
        fuelAccounts: preview.fuelAccounts.map((account) => account.code),
        lubricantsAccounts: preview.lubricantsAccounts.map((account) => account.code),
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
            <Modal.Heading>Новый отчёт Транспорта</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Поступление топлива на склад (
              <code>turnover_dt</code>
              , руб.) и расходы на ГСМ (
              <code>turnover_kt</code>
              , руб.) за всю ISO-неделю Пн–Вс (без субсчетов, максимум
              {' '}
              {MAX_REPORT_WEEKS}
              {' '}
              недели).
            </p>

            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mechanics-report-date-from">Дата начала</Label>
                  <Input
                    id="mechanics-report-date-from"
                    type="date"
                    variant="secondary"
                    value={dateFrom}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setDateFrom)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mechanics-report-date-to">Дата окончания</Label>
                  <Input
                    id="mechanics-report-date-to"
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
                  Загрузить из 1С
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mechanics-report-fuel-accounts">Счета поступления топлива на склад</Label>
                  <Input
                    id="mechanics-report-fuel-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="10.03.1, 10.3С.1"
                    value={fuelAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setFuelAccountsInput)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mechanics-report-lubricants-accounts">Счета расходов на ГСМ</Label>
                  <Input
                    id="mechanics-report-lubricants-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="10.03.3, 10.3С.3"
                    value={lubricantsAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setLubricantsAccountsInput)(event.target.value)}
                  />
                </div>
              </div>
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
                <Spinner aria-label="Загрузка данных из 1С" color="accent" size="md" />
                <span className="text-muted text-sm">Загрузка данных из 1С...</span>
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
                  <table className="w-full min-w-[680px] border-collapse text-sm">
                    <thead className="bg-surface sticky top-0 z-10">
                      <tr className="border-border border-b text-left">
                        <th className="w-9 px-2 py-2.5" aria-label="Развернуть" />
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Неделя
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Расходы на топливо
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Расходы на ГСМ
                        </th>
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Статус
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.weeks.map((week) => {
                        const key = week.period.startDate;
                        const isExpanded = Boolean(expandedWeeks[key]);
                        const hasNegative = week.warnings.length > 0;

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
                              <td
                                className={`px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                                  week.fuel.grandTotal < 0 ? 'text-danger' : ''
                                }`}
                              >
                                {formatAmount(week.fuel.grandTotal)}
                              </td>
                              <td
                                className={`px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                                  week.lubricants.grandTotal < 0 ? 'text-danger' : ''
                                }`}
                              >
                                {formatAmount(week.lubricants.grandTotal)}
                              </td>
                              <td className="px-3 py-2.5 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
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
                                  {hasNegative ? (
                                    <Chip size="sm" color="danger" variant="soft">
                                      <Chip.Label>!</Chip.Label>
                                    </Chip>
                                  ) : null}
                                </div>
                              </td>
                            </tr>

                            {isExpanded ? (
                              <tr className="border-border/70 bg-background/60 border-b">
                                <td colSpan={5} className="p-3">
                                  {week.warnings.length > 0 ? (
                                    <Alert status="warning" className="mb-3">
                                      <Alert.Indicator />
                                      <Alert.Content>
                                        <Alert.Title>Предупреждения за неделю</Alert.Title>
                                        <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs">
                                          {week.warnings.map((warning, index) => (
                                            <li key={index}>{warning}</li>
                                          ))}
                                        </ul>
                                      </Alert.Content>
                                    </Alert>
                                  ) : null}

                                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                                    <SectionBreakdownTable
                                      title="Поступление топлива на склад (turnover_dt, Пн–Вс)"
                                      accounts={preview.fuelAccounts}
                                      section={week.fuel}
                                    />
                                    <SectionBreakdownTable
                                      title="Расходы на ГСМ (turnover_kt, Пн–Вс)"
                                      accounts={preview.lubricantsAccounts}
                                      section={week.lubricants}
                                    />
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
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
