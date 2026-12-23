'use client';

import {
  ArrowDownToLine,
  ArrowRotateRight,
  ChevronDown,
  ChevronRight,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Input,
  Label,
  Modal,
  Spinner,
} from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { useEffect, useMemo, useState } from 'react';

import { ButtonCopy } from '@/components/ButtonCopy';
import { triggerBrowserDownload } from '@/lib/download';
import {
  formatDate,
  formatDateTime,
  formatValueMillionsFull,
} from '@/lib/utils';
import {
  callsStatsPeriodChanged,
  callsStatsSelectedCodesChanged,
} from '@/redux/citizenAppeals/citizenAppealsSlice';
import {
  fetchCallsStatsDepartments,
  fetchCallsStatsReport,
} from '@/redux/citizenAppeals/citizenAppealsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { CallsStatsMetricGroup } from '@/types/features/citizenAppeals';

import {
  buildCallsStatsTxtFilename,
  CALLS_STATS_PRESETS,
  formatOtherDispositions,
  getCallsStatsPresetRange,
  getTodayMoscowDate,
  isCallsStatsQueryDirty,
  MAX_CALLS_STATS_RANGE_DAYS,
  resolveEffectiveNumbers,
  validateCallsStatsPeriod,
  type CallsStatsPresetId,
} from './utils';

type ViewMode = 'table' | 'text';

function MetricCell({ metric }: { metric: CallsStatsMetricGroup }) {
  return (
    <td className="px-3 py-2 text-right align-top tabular-nums">
      <div className="font-semibold whitespace-nowrap">
        {formatValueMillionsFull(metric.count, 0)}
      </div>
      {metric.count > 0 ? (
        <div className="text-muted mt-0.5 text-[11px] whitespace-nowrap">
          макс. {formatValueMillionsFull(metric.maxPerDay, 0)}/д · {metric.durationFormatted}
        </div>
      ) : null}
    </td>
  );
}

interface CallsStatsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CallsStatsModal({ isOpen, onOpenChange }: CallsStatsModalProps) {
  const dispatch = useAppDispatch();
  const {
    departments,
    departmentsLoading,
    departmentsLoaded,
    departmentsError,
    dateFrom,
    dateTo,
    selectedCodes,
    report,
    lastQuery,
    loading,
    error,
  } = useAppSelector((state) => state.citizenAppeals.callsStats);

  const [departmentsExpanded, setDepartmentsExpanded] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    if (!dateFrom && !dateTo) {
      dispatch(callsStatsPeriodChanged(getCallsStatsPresetRange('currentWeek')));
    }
    if (!departmentsLoaded && !departmentsLoading) {
      void dispatch(fetchCallsStatsDepartments());
    }
  }, [dateFrom, dateTo, departmentsLoaded, departmentsLoading, dispatch, isOpen]);

  const effectiveNumbers = useMemo(
    () => resolveEffectiveNumbers(selectedCodes, departments),
    [departments, selectedCodes],
  );

  const selectedSet = useMemo(() => {
    if (selectedCodes === null) {
      return new Set(departments.map((dept) => dept.code));
    }
    return new Set(selectedCodes);
  }, [departments, selectedCodes]);

  const selectedCount = selectedCodes === null ? departments.length : selectedSet.size;
  const allSelected = selectedCodes === null || (
    departments.length > 0 && selectedCount === departments.length
  );
  const noneSelected = selectedCodes !== null && selectedCodes.length === 0;

  const isDirty = useMemo(
    () => isCallsStatsQueryDirty(lastQuery, dateFrom, dateTo, effectiveNumbers),
    [dateFrom, dateTo, effectiveNumbers, lastQuery],
  );

  const todayMoscow = getTodayMoscowDate();
  const activePresetId = useMemo<CallsStatsPresetId | null>(() => {
    if (!dateFrom || !dateTo) return null;
    for (const preset of CALLS_STATS_PRESETS) {
      const range = getCallsStatsPresetRange(preset.id, todayMoscow);
      if (range.dateFrom === dateFrom && range.dateTo === dateTo) {
        return preset.id;
      }
    }
    return null;
  }, [dateFrom, dateTo, todayMoscow]);

  const departmentsSummaryLabel = useMemo(() => {
    if (departmentsLoading && departments.length === 0) {
      return 'Подразделения: загрузка...';
    }
    if (departmentsError && departments.length === 0) {
      return 'Подразделения: Все по умолчанию (не удалось загрузить список)';
    }
    if (departments.length === 0) {
      return 'Подразделения: Все по умолчанию';
    }
    if (allSelected) {
      return `Подразделения: Все (${departments.length})`;
    }
    if (noneSelected) {
      return 'Подразделения: не выбраны';
    }
    return `Подразделения: выбрано ${selectedCount} из ${departments.length}`;
  }, [allSelected, departments.length, departmentsError, departmentsLoading, noneSelected, selectedCount]);

  const handleDateChange = (field: 'dateFrom' | 'dateTo', value: string) => {
    setValidationError(null);
    dispatch(
      callsStatsPeriodChanged({
        dateFrom: field === 'dateFrom' ? value : dateFrom,
        dateTo: field === 'dateTo' ? value : dateTo,
      }),
    );
  };

  const handlePresetPress = (presetId: CallsStatsPresetId) => {
    setValidationError(null);
    dispatch(callsStatsPeriodChanged(getCallsStatsPresetRange(presetId)));
  };

  const handleToggleDepartment = (code: string, checked: boolean) => {
    setValidationError(null);
    const nextSet = new Set(selectedSet);
    if (checked) {
      nextSet.add(code);
    } else {
      nextSet.delete(code);
    }
    const ordered = departments
      .filter((dept) => nextSet.has(dept.code))
      .map((dept) => dept.code);
    dispatch(
      callsStatsSelectedCodesChanged(
        ordered.length === departments.length ? null : ordered,
      ),
    );
  };

  const handleSelectAllDepartments = () => {
    setValidationError(null);
    dispatch(callsStatsSelectedCodesChanged(null));
  };

  const handleClearAllDepartments = () => {
    setValidationError(null);
    dispatch(callsStatsSelectedCodesChanged([]));
  };

  const handleRunReport = (refresh = false) => {
    const periodError = validateCallsStatsPeriod(dateFrom, dateTo);
    if (periodError) {
      setValidationError(periodError);
      return;
    }
    if (noneSelected) {
      setValidationError('Выберите хотя бы одно подразделение.');
      return;
    }

    setValidationError(null);
    void dispatch(
      fetchCallsStatsReport({
        dateFrom,
        dateTo,
        numbers: effectiveNumbers,
        refresh,
      }),
    );
  };

  const handleDownloadTxt = () => {
    if (!report) return;
    const blob = new Blob([report.formattedText], {
      type: 'text/plain;charset=utf-8',
    });
    triggerBrowserDownload(
      blob,
      buildCallsStatsTxtFilename(report.period.dateFrom, report.period.dateTo),
    );
  };

  const displayError = validationError ?? error;
  const summaryOtherDispositions = report
    ? formatOtherDispositions(report.summary.byDisposition)
    : null;

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" size="lg">
        <Modal.Dialog className="max-w-[95vw] xl:max-w-5xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Статистика звонков</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[180px_180px_auto] sm:items-end">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="calls-stats-date-from">Дата от</Label>
                  <Input
                    id="calls-stats-date-from"
                    type="date"
                    variant="secondary"
                    value={dateFrom}
                    disabled={loading}
                    onChange={(event) => handleDateChange('dateFrom', event.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="calls-stats-date-to">Дата до</Label>
                  <Input
                    id="calls-stats-date-to"
                    type="date"
                    variant="secondary"
                    value={dateTo}
                    disabled={loading}
                    onChange={(event) => handleDateChange('dateTo', event.target.value)}
                  />
                </div>

                <Button
                  type="button"
                  variant={!report || isDirty ? 'primary' : 'secondary'}
                  isDisabled={loading || noneSelected}
                  className="sm:justify-self-start"
                  onPress={() => handleRunReport(false)}
                >
                  {loading ? <Spinner size="sm" color="current" /> : null}
                  Сформировать
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CALLS_STATS_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    size="sm"
                    variant={activePresetId === preset.id ? 'secondary' : 'tertiary'}
                    isDisabled={loading}
                    onPress={() => handlePresetPress(preset.id)}
                  >
                    {preset.label}
                  </Button>
                ))}
                <span className="text-muted ms-auto hidden text-xs sm:inline">
                  Макс. период — {MAX_CALLS_STATS_RANGE_DAYS} день
                </span>
              </div>

              <div className="border-border bg-default/30 rounded-xl border">
                <button
                  type="button"
                  className="hover:bg-default/50 flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors"
                  onClick={() => setDepartmentsExpanded((prev) => !prev)}
                >
                  <span className="flex items-center gap-1.5">
                    {departmentsExpanded ? (
                      <ChevronDown className="text-muted size-4 shrink-0" />
                    ) : (
                      <ChevronRight className="text-muted size-4 shrink-0" />
                    )}
                    <span>{departmentsSummaryLabel}</span>
                  </span>
                  {departmentsLoading ? <Spinner size="sm" color="accent" /> : null}
                </button>

                {departmentsExpanded ? (
                  <div className="border-border flex flex-col gap-2.5 border-t px-3 py-2.5">
                    {departmentsError ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-danger">{departmentsError}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="tertiary"
                          isDisabled={departmentsLoading}
                          onPress={() => void dispatch(fetchCallsStatsDepartments())}
                        >
                          Повторить
                        </Button>
                      </div>
                    ) : null}

                    {departments.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="tertiary"
                            isDisabled={loading || allSelected}
                            onPress={handleSelectAllDepartments}
                          >
                            Выбрать все
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="tertiary"
                            isDisabled={loading || noneSelected}
                            onPress={handleClearAllDepartments}
                          >
                            Снять все
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {departments.map((dept) => (
                            <Checkbox
                              key={dept.code}
                              isSelected={selectedSet.has(dept.code)}
                              isDisabled={loading}
                              onChange={(checked) => handleToggleDepartment(dept.code, checked)}
                            >
                              <Checkbox.Content>
                                <Checkbox.Control>
                                  <Checkbox.Indicator />
                                </Checkbox.Control>
                                <span className="text-sm leading-snug">
                                  {dept.name}
                                  <span className="text-muted ms-1 font-mono text-xs">
                                    ({dept.code})
                                  </span>
                                </span>
                              </Checkbox.Content>
                            </Checkbox>
                          ))}
                        </div>
                      </>
                    ) : !departmentsLoading && !departmentsError ? (
                      <p className="text-muted text-xs">Справочник подразделений пуст.</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {displayError ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Ошибка</Alert.Title>
                  <Alert.Description>{displayError}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {loading ? (
              <div className="border-border bg-default/20 flex items-center justify-center gap-3 rounded-xl border px-4 py-6">
                <Spinner aria-label="Загрузка статистики звонков" color="accent" size="md" />
                <div className="text-sm">
                  <div className="font-medium">Выгрузка статистики звонков с АТС...</div>
                  <div className="text-muted text-xs">
                    Холодная загрузка за несколько дней занимает 10–15 сек, за месяц — до минуты.
                  </div>
                </div>
              </div>
            ) : null}

            {report && isDirty && !loading ? (
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>Параметры изменены</Alert.Title>
                  <Alert.Description>
                    Нажмите «Сформировать», чтобы обновить отчёт под выбранный период и подразделения.
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {report ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                    <span className="font-medium">
                      с {formatDate(report.period.dateFrom)} по{' '}
                      {formatDate(report.period.dateTo)}
                    </span>
                    <span className="text-muted">({report.meta.daysCount} дн.)</span>
                    <Chip
                      size="sm"
                      color={report.meta.cached ? 'default' : 'success'}
                      variant="soft"
                    >
                      <Chip.Label>
                        {report.meta.cached ? 'Из кэша' : 'Актуально с АТС'}
                      </Chip.Label>
                    </Chip>
                    <span className="text-muted text-xs">
                      {formatDateTime(report.meta.generatedAt)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="tertiary"
                    isDisabled={loading || noneSelected}
                    onPress={() => handleRunReport(true)}
                  >
                    <ArrowRotateRight className="size-3.5" />
                    Обновить с АТС
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Segment
                    aria-label="Формат отображения отчёта"
                    selectedKey={viewMode}
                    size="sm"
                    onSelectionChange={(key: Key) => setViewMode(String(key) as ViewMode)}
                  >
                    <Segment.Item id="table">Таблица</Segment.Item>
                    <Segment.Item id="text">Текст</Segment.Item>
                  </Segment>

                  <div className="flex flex-wrap items-center gap-2">
                    <ButtonCopy
                      size="sm"
                      variant="secondary"
                      textToCopy={report.formattedText}
                      successMessage="Текст статистики скопирован"
                    >
                      Скопировать текст
                    </ButtonCopy>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onPress={handleDownloadTxt}
                    >
                      <ArrowDownToLine className="size-4" />
                      Скачать .txt
                    </Button>
                  </div>
                </div>

                {viewMode === 'table' ? (
                  <div className="border-border bg-surface max-h-[50vh] overflow-auto rounded-xl border">
                    <table className="w-full min-w-[540px] border-collapse text-sm">
                      <thead className="bg-surface sticky top-0 z-10">
                        <tr className="border-border border-b text-left">
                          <th className="text-muted px-3 py-2.5 font-semibold">
                            Подразделение
                          </th>
                          <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            Всего
                          </th>
                          <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            Отвечено
                          </th>
                          <th className="text-muted px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            Без ответа
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.departments.map((dept) => {
                          const otherDisp = formatOtherDispositions(dept.byDisposition);
                          return (
                            <tr
                              key={dept.code}
                              className="border-border/60 border-b last:border-b-0"
                            >
                              <td className="px-3 py-2 align-top">
                                <div className="font-medium">
                                  {dept.name || dept.code}
                                  <span className="text-muted ms-1.5 font-mono text-xs font-normal">
                                    ({dept.code})
                                  </span>
                                </div>
                                {otherDisp ? (
                                  <div className="text-muted mt-0.5 text-[11px]">
                                    Прочее: {otherDisp}
                                  </div>
                                ) : null}
                              </td>
                              <MetricCell metric={dept.total} />
                              <MetricCell metric={dept.answered} />
                              <MetricCell metric={dept.noAnswer} />
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-default/20 border-border border-t font-semibold">
                          <td className="px-3 py-2.5 align-top">
                            <div>Итого</div>
                            {summaryOtherDispositions ? (
                              <div className="text-muted mt-0.5 text-[11px] font-normal">
                                Прочее: {summaryOtherDispositions}
                              </div>
                            ) : null}
                          </td>
                          <MetricCell metric={report.summary.total} />
                          <MetricCell metric={report.summary.answered} />
                          <MetricCell metric={report.summary.noAnswer} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <pre className="app-scrollbar border-border bg-default/30 max-h-[50vh] overflow-auto rounded-xl border p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap select-all sm:text-sm">
                    {report.formattedText}
                  </pre>
                )}
              </div>
            ) : null}
          </Modal.Body>

          <Modal.Footer>
            <Button
              type="button"
              variant="secondary"
              onPress={() => onOpenChange(false)}
            >
              Закрыть
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
