import { analyticsChartColors } from '@/config';
import {
  type FinanceReportsApiResponse,
  type FinanceRootMetricKeyValue,
  type FinanceTrendVisualBlock,
} from '@/types/features/analytics';
import type { StackedChartDatum, StackedChartStackSeries } from '@/types/charts';

import {
  extractMetricTrend,
  findRootMetric,
  formatWeekRangeLabel,
} from './helpers';

const chartColors = [...analyticsChartColors];

type FinanceBreakdownSeries = Record<string, number[]>;
type FinanceBreakdownLabels = Record<string, string>;

function extractChildrenBreakdown(
  weeks: FinanceReportsApiResponse['weeks'],
  rootMetricKey: string,
): { series: FinanceBreakdownSeries; labels: FinanceBreakdownLabels } {
  const labels: FinanceBreakdownLabels = {};

  for (const week of weeks) {
    const root = findRootMetric(week.reports, rootMetricKey);
    if (!root) continue;
    for (const child of root.children) {
      labels[child.metric_key] = child.name;
    }
  }

  const series: FinanceBreakdownSeries = {};
  for (const metricKey of Object.keys(labels)) {
    series[metricKey] = weeks.map((week) => {
      const root = findRootMetric(week.reports, rootMetricKey);
      const child = root?.children.find((node) => node.metric_key === metricKey);
      return child?.valueNumber ?? 0;
    });
  }

  return { series, labels };
}

function buildStackSeries(
  breakdownSeries: FinanceBreakdownSeries,
  breakdownLabels: FinanceBreakdownLabels,
): StackedChartStackSeries[] {
  return Object.keys(breakdownSeries).map((metricKey, index) => ({
    dataKey: metricKey,
    color: chartColors[index % chartColors.length],
    name: breakdownLabels[metricKey] ?? metricKey,
  }));
}

function buildStackedChartData(
  trendWithValues: { label: string; value: number }[],
  breakdownSeries: FinanceBreakdownSeries,
  stackSeries: StackedChartStackSeries[],
): StackedChartDatum[] {
  if (stackSeries.length === 0) {
    return trendWithValues.map((point) => ({ label: point.label, value: point.value }));
  }

  return trendWithValues.map((point, index) => {
    const row: StackedChartDatum = { label: point.label, value: point.value };
    stackSeries.forEach((stack) => {
      row[stack.dataKey] = breakdownSeries[stack.dataKey][index] ?? 0;
    });
    return row;
  });
}

function buildRadialSlices(
  breakdownSeries: FinanceBreakdownSeries,
  breakdownLabels: FinanceBreakdownLabels,
  index: number,
): FinanceTrendVisualBlock['radialChartCategorySlices'] {
  return Object.keys(breakdownSeries).map((metricKey, i) => ({
    label: breakdownLabels[metricKey] ?? metricKey,
    value: breakdownSeries[metricKey][index] ?? 0,
    fill: chartColors[i % chartColors.length],
  }));
}

function buildFinanceTrendVisualBlock(options: {
  trend: number[];
  labels: string[];
  currentIndex: number;
  breakdownSeries: FinanceBreakdownSeries;
  breakdownLabels: FinanceBreakdownLabels;
}): FinanceTrendVisualBlock {
  const { trend, labels, currentIndex, breakdownSeries, breakdownLabels } = options;
  const trendWithValues = trend.map((value, i) => ({
    value,
    label: labels[i],
  }));
  const stackSeries = buildStackSeries(breakdownSeries, breakdownLabels);
  const stackedChartData = buildStackedChartData(trendWithValues, breakdownSeries, stackSeries);
  const radialChartCategorySlices = buildRadialSlices(breakdownSeries, breakdownLabels, currentIndex);

  return {
    areaChartPeriodTotals: trendWithValues,
    areaChartCategoryStackSeries: stackSeries,
    areaChartStackedPoints: stackedChartData,
    areaChartSelectedPeriodIndex: currentIndex,
    showStacked: stackSeries.length > 0,
    currentSlice: -1,
    radialChartCategorySlices,
  };
}

export function buildFinanceRadialSlicesAtPeriod(
  data: FinanceReportsApiResponse,
  rootMetricKey: FinanceRootMetricKeyValue,
  periodIndex: number,
): FinanceTrendVisualBlock['radialChartCategorySlices'] {
  const { weeks } = data;
  if (weeks.length === 0) {
    return [];
  }

  const { series, labels } = extractChildrenBreakdown(weeks, rootMetricKey);
  const clampedIndex = Math.min(Math.max(periodIndex, 0), weeks.length - 1);
  return buildRadialSlices(series, labels, clampedIndex);
}

export function buildFinanceTrendVisualBlockFromReports(
  data: FinanceReportsApiResponse,
  rootMetricKey: FinanceRootMetricKeyValue,
  selectedPeriodIndex?: number,
): FinanceTrendVisualBlock | null {
  const { weeks } = data;
  if (weeks.length === 0) {
    return null;
  }

  const labels = weeks.map((week) => formatWeekRangeLabel(week.startDate, week.endDate));
  const defaultIndex = Math.max(labels.length - 1, 0);
  const currentIndex =
    selectedPeriodIndex === undefined
      ? defaultIndex
      : Math.min(Math.max(selectedPeriodIndex, 0), defaultIndex);

  const trend = extractMetricTrend(weeks, rootMetricKey);
  const { series, labels: breakdownLabels } = extractChildrenBreakdown(weeks, rootMetricKey);

  return buildFinanceTrendVisualBlock({
    trend,
    labels,
    currentIndex,
    breakdownSeries: series,
    breakdownLabels,
  });
}
