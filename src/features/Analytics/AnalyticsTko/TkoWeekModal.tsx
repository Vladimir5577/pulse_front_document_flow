'use client';

import { Modal, Spinner, Table } from '@heroui/react';
import { useEffect, useMemo } from 'react';

import type { MetricValueClickProps } from '@/features/Analytics/components/TableAnalytics/MetricValue';
import { formatDateHumanized } from '@/lib/utils';
import { fetchTkoWeekData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import {
  TkoRootMetricKey,
  type AnalyticsTkoDay,
  type AnalyticsTkoMachineryRow,
  type AnalyticsTkoMetric,
} from '@/types/features/analyticsTko';

import { parseTkoMetricKey } from './utils/parseTkoMetricKey';

const MACHINERY_METRIC: AnalyticsTkoMetric = {
  key: TkoRootMetricKey.MachineryWork,
  label: 'Работа техники (ч)',
  unit: 'ч',
  type: 'num',
};

type ModalTableRow =
  | { kind: 'metric'; metric: AnalyticsTkoMetric }
  | { kind: 'machinery-total' }
  | { kind: 'machinery-item'; vehicle: AnalyticsTkoMachineryRow };

function formatHoursSum(sum: number): string {
  return Number.isInteger(sum) ? String(sum) : String(Number(sum.toFixed(3)));
}

function sumMachineryForDay(day: AnalyticsTkoDay, vehicles: AnalyticsTkoMachineryRow[]): string {
  let sum = 0;
  let hasValue = false;
  for (const vehicle of vehicles) {
    const raw = day.machineryValues?.[String(vehicle.id)]?.trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    sum += value;
    hasValue = true;
  }
  return hasValue ? formatHoursSum(sum) : '';
}

function sumVehicleAcrossDays(days: AnalyticsTkoDay[], vehicleId: number): string {
  let sum = 0;
  let hasValue = false;
  const key = String(vehicleId);
  for (const day of days) {
    const raw = day.machineryValues?.[key]?.trim();
    if (!raw) continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) continue;
    sum += value;
    hasValue = true;
  }
  return hasValue ? formatHoursSum(sum) : '';
}

function sumAllMachineryAcrossDays(days: AnalyticsTkoDay[], vehicles: AnalyticsTkoMachineryRow[]): string {
  let sum = 0;
  let hasValue = false;
  for (const day of days) {
    for (const vehicle of vehicles) {
      const raw = day.machineryValues?.[String(vehicle.id)]?.trim();
      if (!raw) continue;
      const value = Number(raw);
      if (!Number.isFinite(value)) continue;
      sum += value;
      hasValue = true;
    }
  }
  return hasValue ? formatHoursSum(sum) : '';
}

type AnalyticsTkoMetricWithUnit = AnalyticsTkoMetric & { unit?: string };

function formatMetricValueWithUnit(
  value: string,
  metric: AnalyticsTkoMetricWithUnit,
  options: { showTextUnit?: boolean } = {},
): React.ReactNode {
  if (!value) {
    return '—';
  }

  if (!metric.unit || (metric.type === 'text' && !options.showTextUnit)) {
    return value;
  }

  return (
    <>
      <span className="tabular-nums">{value}</span>
      <span className="ml-1 text-muted-foreground">{metric.unit}</span>
    </>
  );
}

function sumMetricWeekDays(days: AnalyticsTkoDay[], metric: AnalyticsTkoMetric): string {
  if (metric.type === 'text') {
    const filledDaysCount = days.reduce((count, day) => {
      const raw = day.values[metric.key]?.trim();
      return raw ? count + 1 : count;
    }, 0);

    return filledDaysCount > 0 ? String(filledDaysCount) : '—';
  }

  let sum = 0;
  let hasValue = false;

  for (const day of days) {
    const raw = day.values[metric.key];
    if (!raw) {
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      continue;
    }
    sum += value;
    hasValue = true;
  }

  if (!hasValue) {
    return '—';
  }

  return Number.isInteger(sum) ? String(sum) : String(Number(sum.toFixed(2)));
}

type TkoWeekModalProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  valueProps: MetricValueClickProps | null;
};

export function TkoWeekModal({ isOpen, onOpenChange, valueProps }: TkoWeekModalProps) {
  const dispatch = useAppDispatch();
  const weekData = useAppSelector((state) => state.analyticsTko.weekData);
  const weekLoading = useAppSelector((state) => state.analyticsTko.weekLoading);
  const weekError = useAppSelector((state) => state.analyticsTko.weekError);

  const { rootMetricKey, polygonId } = useMemo(
    () => parseTkoMetricKey(valueProps?.metricKey ?? ''),
    [valueProps?.metricKey],
  );

  useEffect(() => {
    if (!isOpen || !valueProps) {
      return;
    }

    void dispatch(
      fetchTkoWeekData({
        week: valueProps.periodStartDate,
        polygonId,
      }),
    );
  }, [dispatch, isOpen, polygonId, valueProps]);

  const selectedPolygonName = weekData?.polygons.find((polygon) => polygon.id === weekData.selectedPolygonId)?.name;

  const filledMachineryRows = useMemo(() => {
    if (!weekData?.machineryRows?.length) {
      return [];
    }
    return weekData.machineryRows.filter((vehicle) =>
      weekData.days.some((day) => Boolean(day.machineryValues?.[String(vehicle.id)]?.trim())),
    );
  }, [weekData]);

  const modalRows = useMemo<ModalTableRow[]>(() => {
    if (!weekData) {
      return [];
    }
    const rows: ModalTableRow[] = [];
    let insertedMachinery = false;

    const pushMachineryRows = () => {
      rows.push({ kind: 'machinery-total' });
      for (const vehicle of filledMachineryRows) {
        rows.push({ kind: 'machinery-item', vehicle });
      }
      insertedMachinery = true;
    };

    for (const metric of weekData.metrics) {
      rows.push({ kind: 'metric', metric });
      if (metric.key === TkoRootMetricKey.TerminalVolume) {
        pushMachineryRows();
      }
    }

    if (!insertedMachinery) {
      pushMachineryRows();
    }

    return rows;
  }, [filledMachineryRows, weekData]);

  const columns = useMemo(() => {
    if (!weekData) {
      return [];
    }

    return [
      { id: 'metric', name: 'Метрика', className: 'min-w-[180px]' },
      ...weekData.days.map((day) => ({
        id: day.date,
        name: `${day.dow} ${day.short}`,
        className: 'min-w-[88px]',
      })),
      { id: 'total', name: 'Итого', className: 'min-w-[88px]' },
    ];
  }, [weekData]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container>
        <Modal.Dialog className="max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {selectedPolygonName}
              <div className="text-xs text-muted">
                {formatDateHumanized(valueProps?.periodStartDate) + ' - ' + formatDateHumanized(valueProps?.periodEndDate)}
              </div>
            </Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {weekLoading && (
              <div className="flex justify-center py-10">
                <Spinner size="lg" />
              </div>
            )}

            {!weekLoading && weekError && (
              <p className="text-danger text-sm" role="alert">
                {weekError}
              </p>
            )}

            {!weekLoading && !weekError && weekData && (
              <Table variant="primary" className="!bg-accent-soft">
                <Table.ScrollContainer>
                  <Table.Content aria-label="Суточная аналитика ТКО" className="min-w-[720px]">
                    <Table.Header columns={columns} className="!bg-transparent">
                      {(column) => (
                        <Table.Column
                          isRowHeader={column.id === 'metric'}
                          className={`!font-bold !text-foreground after:!bg-accent/30 ${column.className}`}
                        >
                          {column.name}
                        </Table.Column>
                      )}
                    </Table.Header>
                    <Table.Body>
                      {modalRows.map((row, rowIndex) => {
                        const isLastRow = rowIndex === modalRows.length - 1;
                        const lastRowBorder = isLastRow ? '[&_td]:border-b-0' : '';

                        if (row.kind === 'machinery-total') {
                          const isSelectedMetric = rootMetricKey === TkoRootMetricKey.MachineryWork;
                          const weekTotal = sumAllMachineryAcrossDays(weekData.days, filledMachineryRows);

                          return (
                            <Table.Row
                              key={MACHINERY_METRIC.key}
                              id={MACHINERY_METRIC.key}
                              className={[lastRowBorder, isSelectedMetric ? 'bg-accent/10' : '']
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <Table.Cell className={isSelectedMetric ? 'font-semibold text-accent' : 'font-medium'}>
                                {MACHINERY_METRIC.label}
                              </Table.Cell>
                              {weekData.days.map((day) => (
                                <Table.Cell key={`machinery_work-${day.date}`}>
                                  {formatMetricValueWithUnit(
                                    sumMachineryForDay(day, filledMachineryRows),
                                    MACHINERY_METRIC,
                                  )}
                                </Table.Cell>
                              ))}
                              <Table.Cell>
                                {isSelectedMetric ? (
                                  <span className="inline-flex text-xl rounded-md bg-accent-soft px-2 py-1 font-bold text-accent-soft-foreground tabular-nums ring-1 ring-accent/20 ring-inset">
                                    {formatMetricValueWithUnit(weekTotal, MACHINERY_METRIC)}
                                  </span>
                                ) : (
                                  <span className="font-medium tabular-nums">
                                    {formatMetricValueWithUnit(weekTotal, MACHINERY_METRIC)}
                                  </span>
                                )}
                              </Table.Cell>
                            </Table.Row>
                          );
                        }

                        if (row.kind === 'machinery-item') {
                          const { vehicle } = row;
                          const isParentSelected = rootMetricKey === TkoRootMetricKey.MachineryWork;
                          const vehicleTotal = sumVehicleAcrossDays(weekData.days, vehicle.id);

                          return (
                            <Table.Row
                              key={`machinery_${vehicle.id}`}
                              id={`machinery_${vehicle.id}`}
                              className={[
                                lastRowBorder,
                                isParentSelected ? 'bg-accent/5' : 'bg-default/20',
                              ]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <Table.Cell className="pl-6 text-muted-foreground font-normal">
                                {vehicle.name} (ч)
                              </Table.Cell>
                              {weekData.days.map((day) => (
                                <Table.Cell
                                  key={`machinery_${vehicle.id}-${day.date}`}
                                  className="text-muted-foreground"
                                >
                                  {formatMetricValueWithUnit(
                                    day.machineryValues?.[String(vehicle.id)] ?? '',
                                    MACHINERY_METRIC,
                                  )}
                                </Table.Cell>
                              ))}
                              <Table.Cell>
                                <span className="text-muted-foreground font-medium tabular-nums">
                                  {formatMetricValueWithUnit(vehicleTotal, MACHINERY_METRIC)}
                                </span>
                              </Table.Cell>
                            </Table.Row>
                          );
                        }

                        const { metric } = row;
                        const isSelectedMetric = metric.key === rootMetricKey;

                        return (
                          <Table.Row
                            key={metric.key}
                            id={metric.key}
                            className={[lastRowBorder, isSelectedMetric ? 'bg-accent/10' : '']
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <Table.Cell className={isSelectedMetric ? 'font-semibold text-accent' : 'font-medium'}>
                              {metric.label}
                            </Table.Cell>
                            {weekData.days.map((day) => (
                              <Table.Cell key={`${metric.key}-${day.date}`}>
                                {formatMetricValueWithUnit(day.values[metric.key] ?? '', metric)}
                              </Table.Cell>
                            ))}
                            <Table.Cell>
                              {isSelectedMetric ? (
                                <span className="inline-flex text-xl rounded-md bg-accent-soft px-2 py-1 font-bold text-accent-soft-foreground tabular-nums ring-1 ring-accent/20 ring-inset">
                                  {formatMetricValueWithUnit(sumMetricWeekDays(weekData.days, metric), metric, { showTextUnit: true })}
                                </span>
                              ) : (
                                <span className="font-medium tabular-nums">
                                  {formatMetricValueWithUnit(sumMetricWeekDays(weekData.days, metric), metric, { showTextUnit: true })}
                                </span>
                              )}
                            </Table.Cell>
                          </Table.Row>
                        );
                      })}
                    </Table.Body>
                  </Table.Content>
                </Table.ScrollContainer>
              </Table>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
