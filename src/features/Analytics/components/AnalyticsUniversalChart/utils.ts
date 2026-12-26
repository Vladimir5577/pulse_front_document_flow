import { analyticsChartColors } from '@/config';
import { formatDayMonthHumanized } from '@/lib/utils';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

import type {
  AnalyticsUniversalChartMetricNode,
  AnalyticsUniversalChartWeek,
  BreakdownLabels,
  BreakdownSeries,
  ChildrenSumMismatch,
  PeriodTotal,
  RadialSlice,
} from './types';

const chartColors = [...analyticsChartColors];

export function formatWeekChartLabel(
  startDate: string,
  endDate: string,
  isLast = false,
): string {
  void startDate;
  return formatDayMonthHumanized(resolveWeekEndIso(endDate, isLast));
}

export function resolveWeekEndIso(endDate: string, isLast: boolean): string {
  const date = new Date(endDate);
  if (isLast || Number.isNaN(date.getTime())) {
    return endDate;
  }
  date.setDate(date.getDate() + 1);
  return date.toISOString();
}

export function findMetricByKey(
  nodes: AnalyticsUniversalChartMetricNode[] | undefined,
  key: string,
): AnalyticsUniversalChartMetricNode | undefined {
  for (const node of nodes ?? []) {
    if (node.metric_key === key) {
      return node;
    }
    const nested = findMetricByKey(node.children, key);
    if (nested) {
      return nested;
    }
  }
  return undefined;
}

export function extractMetricTrend(periods: AnalyticsUniversalChartWeek[], key: string): number[] {
  return periods.map((week) => findMetricByKey(week.reports, key)?.valueNumber ?? 0);
}

export function extractChildrenBreakdown(
  periods: AnalyticsUniversalChartWeek[],
  rootMetricKey: string,
): { series: BreakdownSeries; labels: BreakdownLabels } {
  const labels: BreakdownLabels = {};

  for (const week of periods) {
    const metric = findMetricByKey(week.reports, rootMetricKey);
    if (!metric) continue;
    for (const child of metric.children ?? []) {
      labels[child.metric_key] = child.name;
    }
  }

  const series: BreakdownSeries = {};
  for (const childKey of Object.keys(labels)) {
    series[childKey] = periods.map((week) => {
      const metric = findMetricByKey(week.reports, rootMetricKey);
      const child = metric?.children?.find((node) => node.metric_key === childKey);
      return child?.valueNumber ?? 0;
    });
  }

  return { series, labels };
}

export function buildStackSeries(
  breakdownLabels: BreakdownLabels,
  sortedKeys: string[],
): StackedChartStackSeries[] {
  return sortedKeys.map((key, index) => ({
    dataKey: key,
    color: chartColors[index % chartColors.length],
    name: breakdownLabels[key] ?? key,
  }));
}

export function buildStackedChartData(
  trendWithValues: PeriodTotal[],
  breakdownSeries: BreakdownSeries,
  stackSeries: StackedChartStackSeries[],
): StackedChartDatum[] {
  if (stackSeries.length === 0) {
    return trendWithValues.map((point) => ({
      label: point.label,
      tooltipLabel: point.rangeLabel,
      value: point.value,
    }));
  }

  return trendWithValues.map((point, index) => {
    const row: StackedChartDatum = {
      label: point.label,
      tooltipLabel: point.rangeLabel,
      value: point.value,
    };
    stackSeries.forEach((stack) => {
      row[stack.dataKey] = breakdownSeries[stack.dataKey]?.[index] ?? 0;
    });
    return row;
  });
}

export function buildRadialSlices(
  breakdownSeries: BreakdownSeries,
  breakdownLabels: BreakdownLabels,
  periodIndex: number,
  sortedKeys: string[],
): RadialSlice[] {
  return sortedKeys.map((key, i) => ({
    label: breakdownLabels[key] ?? key,
    value: breakdownSeries[key]?.[periodIndex] ?? 0,
    fill: chartColors[i % chartColors.length],
  }));
}

export function findChildrenSumMismatches(
  periods: AnalyticsUniversalChartWeek[],
  rootMetricKey: string,
  chartLabels: string[],
  epsilon: number,
): ChildrenSumMismatch[] {
  const mismatches: ChildrenSumMismatch[] = [];

  periods.forEach((week, index) => {
    const metric = findMetricByKey(week.reports, rootMetricKey);
    if (!metric || !metric.children?.length) {
      return;
    }

    const parentValue = metric.valueNumber ?? 0;
    const childrenSum = metric.children.reduce(
      (sum, child) => sum + (child.valueNumber ?? 0),
      0,
    );

    if (Math.abs(parentValue - childrenSum) > epsilon) {
      mismatches.push({
        periodLabel:
          chartLabels[index] ??
          formatWeekChartLabel(week.startDate, week.endDate, index === periods.length - 1),
        parentValue,
        childrenSum,
      });
    }
  });

  return mismatches;
}

export function resolveMetricTitle(
  periods: AnalyticsUniversalChartWeek[],
  metricKey: string,
  fallbackTitle?: string,
): string {
  for (let i = periods.length - 1; i >= 0; i -= 1) {
    const metric = findMetricByKey(periods[i]!.reports, metricKey);
    if (metric?.name) {
      return metric.name;
    }
  }
  return fallbackTitle ?? metricKey;
}
