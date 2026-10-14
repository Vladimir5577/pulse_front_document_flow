'use client';

import { ArrowDown, ArrowUp, ArrowUpArrowDown } from '@gravity-ui/icons';
import { Table } from '@heroui/react';
import { memo, useMemo, useState } from 'react';

import { formatDateHumanized } from '@/lib/utils';
import type { FinanceMetricNode, FinanceReportsApiResponse } from '@/types/features/analytics';

import { MetricValue, type MetricValueClickHandler } from './MetricValue';

type BreakdownTableRow = {
  id: string;
  category: string;
  unit: string;
  values: (number | null)[];
  level: number;
};

type SortDirection = 'asc' | 'desc';

type SortState = {
  columnId: string;
  direction: SortDirection;
} | null;

type FullFinanceTableProps = {
  dashboardData: FinanceReportsApiResponse | null;
  onValueClick?: MetricValueClickHandler;
  isValueClickable?: (metricKey: string) => boolean;
};

export function formatWeekRangeLabel(startDate: string, endDate: string): string {
  void startDate;
  return formatDateHumanized(endDate);
}

function SortIcon({ columnId, sort }: { columnId: string; sort: SortState }) {
  if (sort?.columnId !== columnId) {
    return <ArrowUpArrowDown className="size-3.5 opacity-40" />;
  }

  return sort.direction === 'asc'
    ? <ArrowUp className="size-3.5" />
    : <ArrowDown className="size-3.5" />;
}

function buildRowsFromAllMetrics(
  reports: FinanceMetricNode[],
  weekIndex: number,
  weeksCount: number,
  metricMap: Map<string, BreakdownTableRow>,
  level: number,
) {
  for (const metric of reports) {
    const existing = metricMap.get(metric.metric_key);
    if (existing) {
      existing.values[weekIndex] = metric.valueNumber;
      if (!existing.unit && metric.unit) {
        existing.unit = metric.unit;
      }
    } else {
      const values: (number | null)[] = Array.from({ length: weeksCount }, () => null);
      values[weekIndex] = metric.valueNumber;
      metricMap.set(metric.metric_key, {
        id: metric.metric_key,
        category: metric.name,
        unit: metric.unit ?? '',
        values,
        level,
      });
    }

    if ((metric.children?.length ?? 0) > 0) {
      buildRowsFromAllMetrics(metric.children, weekIndex, weeksCount, metricMap, level + 1);
    }
  }
}

export const TableAnalytics = memo(function TableAnalytics({
  dashboardData,
  onValueClick,
  isValueClickable,
}: FullFinanceTableProps) {
  const [sort, setSort] = useState<SortState>(null);

  const { periods, periodStartDates, periodEndDates, rows } = useMemo(() => {
    if (!dashboardData || dashboardData.weeks.length === 0) {
      return { periods: [], periodStartDates: [], periodEndDates: [], rows: [] };
    }

    const periods = dashboardData.weeks.map((week) => formatWeekRangeLabel(week.startDate, week.endDate));
    const periodStartDates = dashboardData.weeks.map((week) => week.startDate);
    const periodEndDates = dashboardData.weeks.map((week) => week.endDate);
    const metricMap = new Map<string, BreakdownTableRow>();
    const weeksCount = dashboardData.weeks.length;

    dashboardData.weeks.forEach((week, weekIndex) => {
      buildRowsFromAllMetrics(week.reports, weekIndex, weeksCount, metricMap, 0);
    });

    return {
      periods,
      periodStartDates,
      periodEndDates,
      rows: Array.from(metricMap.values()),
    };
  }, [dashboardData]);

  const sortedRows = useMemo(() => {
    const dataRows = rows.filter((row) => row.id !== 'total');

    if (!sort) {
      return dataRows;
    }

    return [...dataRows].sort((left, right) => {
      let compareResult = 0;

      if (sort.columnId === 'category') {
        compareResult = left.category.localeCompare(right.category, 'ru');
      } else if (sort.columnId.startsWith('period-')) {
        const periodIndex = Number(sort.columnId.replace('period-', ''));
        const leftValue = left.values[periodIndex];
        const rightValue = right.values[periodIndex];
        if (leftValue == null) return rightValue == null ? 0 : 1;
        if (rightValue == null) return -1;
        compareResult = leftValue - rightValue;
      }

      return sort.direction === 'asc' ? compareResult : -compareResult;
    });
  }, [rows, sort]);

  const handleSort = (columnId: string) => {
    setSort((currentSort) => {
      if (currentSort?.columnId !== columnId) {
        return { columnId, direction: 'asc' };
      }

      if (currentSort.direction === 'asc') {
        return { columnId, direction: 'desc' };
      }

      return null;
    });
  };

  if (periods.length === 0 || rows.length === 0) {
    return null;
  }

  const columns = [
    { id: 'category', name: 'Категория', className: 'min-w-[180px]' },
    ...periods.map((label, index) => ({
      id: `period-${index}`,
      name: label,
      className: 'min-w-[120px]',
    })),
  ];

  return (
    
    <>
      <Table variant="primary" className="!bg-accent-soft">
        <Table.ScrollContainer>
          <Table.Content aria-label="Полные данные" className="min-w-[640px]">
            <Table.Header columns={columns} className="!bg-transparent">
              {(column) => (
                <Table.Column
                  isRowHeader={column.id === 'category'}
                  className={`!font-bold !text-foreground after:!bg-accent/30 ${column.className}`}
                >
                  <button
                    type="button"
                    className="inline-flex w-full items-center gap-1.5 text-left font-bold hover:text-accent"
                    onClick={() => handleSort(column.id)}
                  >
                    <span>{column.name}</span>
                    <SortIcon columnId={column.id} sort={sort} />
                  </button>
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {sortedRows.map((row, rowIndex) => {
                const rowValueClick = onValueClick && (!isValueClickable || isValueClickable(row.id))
                  ? onValueClick
                  : undefined;

                return (
                  <Table.Row
                    key={row.id}
                    id={row.id}
                    className={rowIndex === sortedRows.length - 1 ? '[&_td]:border-b-0' : ''}
                  >
                    <Table.Cell>
                      <span
                        className="inline-block"
                        style={{ marginLeft: `${row.level * 16}px` }}
                      >
                        {row.category}
                      </span>
                    </Table.Cell>
                    {row.values.map((value, valueIndex) => (
                      <Table.Cell key={`${row.id}-${valueIndex}`}>
                        {value == null ? '—' : <MetricValue
                          value={value}
                          unit={row.unit || undefined}
                          metricKey={row.id}
                          periodStartDate={periodStartDates[valueIndex] ?? ''}
                          periodEndDate={periodEndDates[valueIndex] ?? ''}
                          onValueClick={rowValueClick}
                        />}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    </>
  );
});
