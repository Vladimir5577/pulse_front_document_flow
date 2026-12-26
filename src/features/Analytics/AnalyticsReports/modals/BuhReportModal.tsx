'use client';

import { ChevronDown, ChevronRight } from '@gravity-ui/icons';
import { Alert, Button, Checkbox, Chip, Input, Label, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { BuhReportPreviewResponse } from '@/types/features/analyticsReports';

import {
  formatReportApiError,
  generateBuhReport,
  previewBuhReport,
} from '../analyticsReportsApi';
import { AccountBreakdownTable } from '../components/AccountBreakdownTable';
import { ReportDiffValue } from '../components/ReportDiffValue';
import {
  formatReportAmount,
  getExistingMetricValue,
  getTodayMoscowDate,
  MAX_REPORT_WEEKS,
  parseAccountsInput,
  validateWeeklyDateRange,
} from '../utils/reportModalUtils';

const DEFAULT_DEBIT_ACCOUNTS_INPUT = '62.01, 60.02';
const DEFAULT_CREDIT_ACCOUNTS_INPUT = '60.01, 62.02';
const DEFAULT_SALARY_ACCOUNTS_INPUT = '70';
const DEFAULT_TAXES_ACCOUNTS_INPUT = '68.01, 68.02, 68.04.1, 68.06, 68.07, 68.08, 68.10';
const DEFAULT_CASHFLOW_ACCOUNTS_INPUT = '51';

interface BuhReportModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

export function BuhReportModal({ isOpen, onOpenChange, onGenerated }: BuhReportModalProps) {
  const router = useRouter();
  const [dateFrom, setDateFrom] = useState(getTodayMoscowDate);
  const [dateTo, setDateTo] = useState(getTodayMoscowDate);
  const [debitAccountsInput, setDebitAccountsInput] = useState(DEFAULT_DEBIT_ACCOUNTS_INPUT);
  const [creditAccountsInput, setCreditAccountsInput] = useState(DEFAULT_CREDIT_ACCOUNTS_INPUT);
  const [salaryAccountsInput, setSalaryAccountsInput] = useState(DEFAULT_SALARY_ACCOUNTS_INPUT);
  const [taxesAccountsInput, setTaxesAccountsInput] = useState(DEFAULT_TAXES_ACCOUNTS_INPUT);
  const [cashflowAccountsInput, setCashflowAccountsInput] = useState(DEFAULT_CASHFLOW_ACCOUNTS_INPUT);
  const [preview, setPreview] = useState<BuhReportPreviewResponse | null>(null);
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
      setDebitAccountsInput(DEFAULT_DEBIT_ACCOUNTS_INPUT);
      setCreditAccountsInput(DEFAULT_CREDIT_ACCOUNTS_INPUT);
      setSalaryAccountsInput(DEFAULT_SALARY_ACCOUNTS_INPUT);
      setTaxesAccountsInput(DEFAULT_TAXES_ACCOUNTS_INPUT);
      setCashflowAccountsInput(DEFAULT_CASHFLOW_ACCOUNTS_INPUT);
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

    const debitAccounts = parseAccountsInput(debitAccountsInput);
    if (debitAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта дебиторки (например, 62.01, 60.02).');
      return;
    }

    const creditAccounts = parseAccountsInput(creditAccountsInput);
    if (creditAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта кредиторки (например, 60.01, 62.02).');
      return;
    }

    const salaryAccounts = parseAccountsInput(salaryAccountsInput);
    if (salaryAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта зарплаты (например, 70).');
      return;
    }

    const taxesAccounts = parseAccountsInput(taxesAccountsInput);
    if (taxesAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта налогов (например, 68.01, 68.02).');
      return;
    }

    const cashflowAccounts = parseAccountsInput(cashflowAccountsInput);
    if (cashflowAccounts.length === 0) {
      setError('Укажите хотя бы один номер счёта денежного потока (например, 51).');
      return;
    }

    setLoadingPreview(true);
    setError(null);
    setPreview(null);
    setExpandedWeeks({});

    try {
      const response = await previewBuhReport({
        dateFrom,
        dateTo,
        debitAccounts,
        creditAccounts,
        salaryAccounts,
        taxesAccounts,
        cashflowAccounts,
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
      const result = await generateBuhReport({
        dateFrom: preview.dateFrom,
        dateTo: preview.dateTo,
        debitAccounts: preview.debitAccounts.map((account) => account.code),
        creditAccounts: preview.creditAccounts.map((account) => account.code),
        salaryAccounts: preview.salaryAccounts.map((account) => account.code),
        taxesAccounts: preview.taxesAccounts.map((account) => account.code),
        cashflowAccounts: preview.cashflowAccounts.map((account) => account.code),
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
            <Modal.Heading>Новый отчёт Бухгалтерии</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-muted text-sm">
              Дебиторка (
              <code>closing_dt</code>
              , с субсчетами) и кредиторка (
              <code>closing_kt</code>
              ) — на воскресенье недели; зарплата и налоги (
              <code>turnover_kt</code>
              ), поступления (
              <code>turnover_dt</code>
              ) и списания (
              <code>turnover_kt</code>
              ) — за всю неделю Пн–Вс (для всех, кроме дебиторки, без субсчетов, максимум
              {' '}
              {MAX_REPORT_WEEKS}
              {' '}
              недели).
            </p>

            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-date-from">Дата начала</Label>
                  <Input
                    id="buh-report-date-from"
                    type="date"
                    variant="secondary"
                    value={dateFrom}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setDateFrom)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-date-to">Дата окончания</Label>
                  <Input
                    id="buh-report-date-to"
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-debit-accounts">Счета дебиторки</Label>
                  <Input
                    id="buh-report-debit-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="62.01, 60.02"
                    value={debitAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setDebitAccountsInput)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-credit-accounts">Счета кредиторки</Label>
                  <Input
                    id="buh-report-credit-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="60.01, 62.02"
                    value={creditAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setCreditAccountsInput)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-salary-accounts">Счета зарплаты</Label>
                  <Input
                    id="buh-report-salary-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="70"
                    value={salaryAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setSalaryAccountsInput)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-taxes-accounts">Счета налогов</Label>
                  <Input
                    id="buh-report-taxes-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="68.01, 68.02, ..."
                    value={taxesAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setTaxesAccountsInput)(event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="buh-report-cashflow-accounts">Счета денежного потока</Label>
                  <Input
                    id="buh-report-cashflow-accounts"
                    type="text"
                    variant="secondary"
                    placeholder="51"
                    value={cashflowAccountsInput}
                    disabled={busy}
                    onChange={(event) => handleFieldChange(setCashflowAccountsInput)(event.target.value)}
                  />
                </div>
              </div>
            </div>

            <p className="text-muted -mt-2 text-xs">
              Если обе даты попадают в одну ISO-неделю, формируется 1 отчёт. Не вводите сводные
              счета 60 или 62 (свернутся субсчета); для налогов по умолчанию не включены 68.04.2 и
              ЕНС 68.90.1 во избежание двойного счёта.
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
                  <table className="w-full min-w-[1160px] border-collapse text-sm">
                    <thead className="bg-surface sticky top-0 z-10">
                      <tr className="border-border border-b text-left">
                        <th className="w-9 px-2 py-2.5" aria-label="Развернуть" />
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Неделя
                        </th>
                        <th className="text-muted px-3 py-2.5 font-semibold whitespace-nowrap">
                          Срез (Вс)
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Дебиторка
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Кредиторка
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Зарплата (ФОТ)
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Налоги
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Поступления
                        </th>
                        <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                          Списания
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
                              <td className="text-muted px-3 py-2.5 tabular-nums whitespace-nowrap">
                                {week.snapshotDate}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.debit.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_debit')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.credit.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_credit')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.salary.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_salary')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.taxes.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_taxes')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.inflow.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_inflow')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                                <ReportDiffValue
                                  value={week.outflow.grandTotal}
                                  previousValue={getExistingMetricValue(week.existingReport, 'finance_outflow')}
                                  format={formatReportAmount}
                                  highlightNegative
                                />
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
                                <td colSpan={10} className="p-3">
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
                                    <AccountBreakdownTable
                                      title="Дебиторская задолженность (closing_dt)"
                                      rootMetricKey="finance_debit"
                                      accounts={preview.debitAccounts}
                                      section={week.debit}
                                      existingReport={week.existingReport}
                                    />
                                    <AccountBreakdownTable
                                      title="Кредиторская задолженность (closing_kt)"
                                      rootMetricKey="finance_credit"
                                      accounts={preview.creditAccounts}
                                      section={week.credit}
                                      existingReport={week.existingReport}
                                    />
                                    <AccountBreakdownTable
                                      title="Начисленная зарплата — ФОТ (turnover_kt, Пн–Вс)"
                                      rootMetricKey="finance_salary"
                                      accounts={preview.salaryAccounts}
                                      section={week.salary}
                                      existingReport={week.existingReport}
                                    />
                                    <AccountBreakdownTable
                                      title="Начисленные налоги (turnover_kt, Пн–Вс)"
                                      rootMetricKey="finance_taxes"
                                      accounts={preview.taxesAccounts}
                                      section={week.taxes}
                                      existingReport={week.existingReport}
                                    />
                                    <AccountBreakdownTable
                                      title="Поступления средств (turnover_dt, Пн–Вс)"
                                      rootMetricKey="finance_inflow"
                                      accounts={preview.cashflowAccounts}
                                      section={week.inflow}
                                      existingReport={week.existingReport}
                                    />
                                    <AccountBreakdownTable
                                      title="Списания средств (turnover_kt, Пн–Вс)"
                                      rootMetricKey="finance_outflow"
                                      accounts={preview.cashflowAccounts}
                                      section={week.outflow}
                                      existingReport={week.existingReport}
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
