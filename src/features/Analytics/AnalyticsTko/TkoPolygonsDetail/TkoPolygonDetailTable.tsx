'use client';

import { Spinner, Table } from '@heroui/react';
import { useLayoutEffect, useMemo, useRef } from 'react';

import { formatDayMonthHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';

import type { AnalyticsTkoDay, AnalyticsTkoMetric } from '@/types/features/analyticsTko';

type AnalyticsTkoMetricWithUnit = AnalyticsTkoMetric & { unit?: string };

function formatPeriodColumnHeader(prefix: string, startDate: string, endDate: string) {
  return (
    <span className="inline-flex flex-col items-start leading-tight">
      <span>{prefix}:</span>
      <span className="whitespace-nowrap">
        {formatDayMonthHumanized(startDate)} - {formatDayMonthHumanized(endDate)}
      </span>
    </span>
  );
}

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

function averageMetricDays(days: AnalyticsTkoDay[], metric: AnalyticsTkoMetric): string {
  if (metric.type === 'text') {
    return '—';
  }

  let sum = 0;
  let count = 0;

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
    count += 1;
  }

  if (count === 0) {
    return '—';
  }

  const average = sum / count;
  return Number.isInteger(average) ? String(average) : String(Number(average.toFixed(2)));
}

function medianMetricDays(days: AnalyticsTkoDay[], metric: AnalyticsTkoMetric): string {
  if (metric.type === 'text') {
    return '—';
  }

  const values: number[] = [];

  for (const day of days) {
    const raw = day.values[metric.key];
    if (!raw) {
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      continue;
    }
    values.push(value);
  }

  if (values.length === 0) {
    return '—';
  }

  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0 ? (values[mid - 1]! + values[mid]!) / 2 : values[mid]!;

  return Number.isInteger(median) ? String(median) : String(Number(median.toFixed(2)));
}

export function TkoPolygonDetailTable() {
  const periodData = useAppSelector((state) => state.analyticsTko.customPeriodData);
  const periodLoading = useAppSelector((state) => state.analyticsTko.customPeriodLoading);
  const periodError = useAppSelector((state) => state.analyticsTko.customPeriodError);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !periodData) {
      return;
    }

    const scrollToEnd = () => {
      const maxScrollLeft = container.scrollWidth - container.clientWidth;
      if (maxScrollLeft > 0) {
        container.scrollLeft = maxScrollLeft;
      }
    };

    scrollToEnd();
    requestAnimationFrame(scrollToEnd);
  }, [periodData]);

  const columns = useMemo(() => {
    if (!periodData) {
      return [];
    }

    const { startDate, endDate } = periodData;

    return [
      { id: 'metric', name: 'Метрика', className: 'min-w-[180px]' },
      ...periodData.days.map((day) => ({
        id: day.date,
        name: `${day.dow} ${day.short}`,
        className: 'min-w-[88px]',
      })),
      {
        id: 'median',
        name: formatPeriodColumnHeader('Медианное', startDate, endDate),
        className: 'min-w-[88px]',
      },
      {
        id: 'average',
        name: formatPeriodColumnHeader('Среднее', startDate, endDate),
        className: 'min-w-[88px]',
      },
      {
        id: 'total',
        name: formatPeriodColumnHeader('Итого', startDate, endDate),
        className: 'min-w-[88px]',
      },
    ];
  }, [periodData]);

  if (periodLoading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="lg" />
      </div>
    );
  }

  if (periodError) {
    return (
      <p className="text-danger text-sm" role="alert">
        {periodError}
      </p>
    );
  }

  if (!periodData) {
    return null;
  }

  return (
    <Table variant="primary" className="!bg-accent-soft">
      <Table.ScrollContainer ref={scrollContainerRef}>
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
            {periodData.metrics.map((metric, rowIndex) => {
              return (
                <Table.Row
                  key={metric.key}
                  id={metric.key}
                  className={rowIndex === periodData.metrics.length - 1 ? '[&_td]:border-b-0' : ''}
                >
                  <Table.Cell className={'font-medium'}>{metric.label}</Table.Cell>
                  {periodData.days.map((day) => (
                    <Table.Cell key={`${metric.key}-${day.date}`}>
                      {formatMetricValueWithUnit(day.values[metric.key] ?? '', metric)}
                    </Table.Cell>
                  ))}
                  <Table.Cell>
                    <span className="font-medium tabular-nums">
                      {formatMetricValueWithUnit(medianMetricDays(periodData.days, metric), metric, {
                        showTextUnit: true,
                      })}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="font-medium tabular-nums">
                      {formatMetricValueWithUnit(averageMetricDays(periodData.days, metric), metric, {
                        showTextUnit: true,
                      })}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="font-medium tabular-nums">
                      {formatMetricValueWithUnit(sumMetricWeekDays(periodData.days, metric), metric, {
                        showTextUnit: true,
                      })}
                    </span>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
