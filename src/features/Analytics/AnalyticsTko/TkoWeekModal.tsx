'use client';

import { Modal, Spinner, Table } from '@heroui/react';
import { useEffect, useMemo } from 'react';

import type { MetricValueClickProps } from '@/components/TableAnalytics/MetricValue';
import { formatDateHumanized } from '@/lib/utils';
import { fetchTkoWeekData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import type { AnalyticsTkoDay, AnalyticsTkoMetric } from '@/types/features/analyticsTko';

import { parseTkoMetricKey } from './utils/parseTkoMetricKey';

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
                      {weekData.metrics.map((metric, rowIndex) => {
                        const isSelectedMetric = metric.key === rootMetricKey;

                        return (
                          <Table.Row
                            key={metric.key}
                            id={metric.key}
                            className={[
                              rowIndex === weekData.metrics.length - 1 ? '[&_td]:border-b-0' : '',
                              isSelectedMetric ? 'bg-accent/10' : '',
                            ]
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
