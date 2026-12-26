'use client';

import { CircleInfo, TriangleExclamation, Xmark } from '@gravity-ui/icons';
import { Card, Popover, Switch, Tooltip } from '@heroui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CurveType } from 'recharts/types/shape/Curve';

import { StackedChart } from '@/components/StackedChart';
import { RadialChart } from '@/components/RadialChart';
import { ButtonIcon } from '@/components/ButtonIcon';
import { formatDayMonthRangeHumanized, formatValueMillions, formatValueMillionsFull } from '@/lib/utils';
import type { StackedChartDatum } from '@/types/charts';
import { useLocalStorage } from '@/hooks/useLocalStorage';

import type { AnalyticsUniversalChartProps, PeriodTotal } from './types';
import {
  buildRadialSlices,
  buildStackSeries,
  buildStackedChartData,
  extractChildrenBreakdown,
  extractMetricTrend,
  findChildrenSumMismatches,
  formatWeekChartLabel,
  resolveMetricTitle,
  resolveWeekEndIso,
} from './utils';

export type {
  AnalyticsUniversalChartMetricNode,
  AnalyticsUniversalChartProps,
  AnalyticsUniversalChartWeek,
} from './types';

export default function AnalyticsUniversalChart({
  periods,
  metricKey,
  unit,
  fallbackTitle,
  compareChildMetricsEpsilon = 0.1,
  hideYAxis = false,
  variant = 'bar',
  chartFooter,
}: AnalyticsUniversalChartProps) {
  const metricTitle = useMemo(
    () => resolveMetricTitle(periods, metricKey, fallbackTitle),
    [periods, metricKey, fallbackTitle],
  );

  const [getChartLineType] = useLocalStorage<CurveType>('chartLineType');
  const [lineType, setLineType] = useState<CurveType>('natural');

  useEffect(() => {
    const storedType = getChartLineType();
    if (storedType) {
      setLineType(storedType);
    }
    const handleStorageChange = () => {
      const newType = getChartLineType() || 'natural';
      setLineType(newType);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [getChartLineType]);

  const chartLabels = useMemo(
    () =>
      periods.map((week, index) =>
        formatWeekChartLabel(week.startDate, week.endDate, index === periods.length - 1),
      ),
    [periods],
  );

  const chartRangeLabels = useMemo(
    () =>
      periods.map((week, index) =>
        formatDayMonthRangeHumanized(
          week.startDate,
          resolveWeekEndIso(week.endDate, index === periods.length - 1),
        ),
      ),
    [periods],
  );

  const defaultPeriodIndex = Math.max(chartLabels.length - 1, 0);

  const breakdownData = useMemo(
    () => extractChildrenBreakdown(periods, metricKey),
    [periods, metricKey],
  );

  const sortedBreakdownKeys = useMemo(() => {
    const { series } = breakdownData;
    return Object.keys(series).sort((a, b) => {
      const sumA = series[a]?.reduce((s, v) => s + v, 0) ?? 0;
      const sumB = series[b]?.reduce((s, v) => s + v, 0) ?? 0;
      return sumB - sumA;
    });
  }, [breakdownData]);

  const { periodTotals, stackSeries, stackedChartData } = useMemo(() => {
    const trend = extractMetricTrend(periods, metricKey);
    const totals: PeriodTotal[] = trend.map((value, i) => ({
      value,
      label: chartLabels[i] ?? '',
      rangeLabel: chartRangeLabels[i] ?? '',
    }));

    const { series: breakdownSeries, labels: breakdownLabels } = breakdownData;

    const series = buildStackSeries(breakdownLabels, sortedBreakdownKeys);
    const stacked = buildStackedChartData(totals, breakdownSeries, series);

    return {
      periodTotals: totals,
      stackSeries: series,
      stackedChartData: stacked,
    };
  }, [periods, metricKey, chartLabels, chartRangeLabels, breakdownData, sortedBreakdownKeys]);

  const childrenSumMismatches = useMemo(() => {
    if (compareChildMetricsEpsilon === false) {
      return [];
    }
    return findChildrenSumMismatches(
      periods,
      metricKey,
      chartLabels,
      compareChildMetricsEpsilon,
    );
  }, [periods, metricKey, chartLabels, compareChildMetricsEpsilon]);

  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState(defaultPeriodIndex);
  const [showStacked, setShowStacked] = useState(() => stackSeries.length > 0);
  const [currentSlice, setCurrentSlice] = useState(-1);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const infoTriggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedPeriodIndex(Math.max(chartLabels.length - 1, 0));
    setShowStacked(stackSeries.length > 0);
    setCurrentSlice(-1);
  }, [periods, metricKey, chartLabels.length, stackSeries.length]);

  const clampedPeriodIndex = Math.min(
    Math.max(selectedPeriodIndex, 0),
    Math.max(periodTotals.length - 1, 0),
  );

  const radialSlices = useMemo(() => {
    const { series, labels } = breakdownData;
    return buildRadialSlices(series, labels, clampedPeriodIndex, sortedBreakdownKeys);
  }, [breakdownData, clampedPeriodIndex, sortedBreakdownKeys]);

  if (periods.length === 0 || periodTotals.length === 0) {
    return null;
  }

  const useStacked = Boolean(showStacked && stackSeries.length);
  const baseChartData = useStacked
    ? stackedChartData
    : periodTotals.map((point) => ({
      label: point.label,
      tooltipLabel: point.rangeLabel,
      value: point.value,
    }));
  const baseStackSeries = useStacked ? stackSeries : undefined;

  const sliceFocused =
    useStacked &&
    currentSlice >= 0 &&
    Boolean(baseStackSeries?.length) &&
    currentSlice < baseStackSeries!.length;

  const chartDataForView: StackedChartDatum[] = sliceFocused
    ? (baseChartData as StackedChartDatum[]).map((row) => {
      const key = baseStackSeries![currentSlice].dataKey;
      return {
        label: row.label,
        tooltipLabel: row.tooltipLabel,
        value: row.value,
        [key]: row[key],
      };
    })
    : (baseChartData as StackedChartDatum[]);

  const stackSeriesForView = sliceFocused ? [baseStackSeries![currentSlice]] : baseStackSeries;

  const periodRangeLabel = periodTotals[clampedPeriodIndex]?.rangeLabel ?? '';
  const periodValue = Number(periodTotals[clampedPeriodIndex]?.value ?? 0);
  const periodValueShort = unit
    ? `${formatValueMillions(periodValue)} ${unit}`
    : formatValueMillions(periodValue);
  const periodValueFull = unit
    ? `${formatValueMillionsFull(periodValue)} ${unit}`
    : formatValueMillionsFull(periodValue);
  const weekCount = periodTotals.length;
  const selectedPeriodLabel = formatDayMonthRangeHumanized(
    periods[0]!.startDate,
    periods[periods.length - 1]!.endDate,
  );

  const hasMismatches = childrenSumMismatches.length > 0;

  return (
    <div className="max-w-[1500px]">
      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5">
        <div className="col-span-1 flex flex-col gap-2 md:col-span-2">
          <Card className="min-h-full">
            <Card.Header>
              <div className="flex flex-wrap items-center gap-2">
                <Card.Title className="text-xl font-semibold leading-7 tracking-tight md:text-2xl">
                  {selectedPeriodLabel} &nbsp; {metricTitle}
                  {sliceFocused ? (
                    <span>
                      &nbsp;&nbsp;
                      {baseStackSeries![currentSlice].name}
                      <ButtonIcon
                        label="Сбросить выбор категории"
                        size="sm"
                        variant="tertiary"
                        className="ml-2 bg-danger/10 text-danger active:bg-danger/15"
                        onPress={() => {
                          setCurrentSlice(-1);
                        }}
                      >
                        <Xmark className="size-4" />
                      </ButtonIcon>
                    </span>
                  ) : null}
                </Card.Title>
                {!sliceFocused ? (
                  <Popover isOpen={isInfoOpen} onOpenChange={setIsInfoOpen}>
                    <Popover.Trigger
                      ref={infoTriggerRef}
                      aria-label={hasMismatches ? 'Несовпадение суммы подкатегорий' : 'Информация'}
                      className="inline-flex shrink-0 cursor-default items-center rounded-full p-0.5 text-muted transition-colors hover:text-foreground"
                      onMouseEnter={() => setIsInfoOpen(true)}
                      onMouseLeave={() => setIsInfoOpen(false)}
                    >
                      {hasMismatches ? (
                        <TriangleExclamation className="size-5 text-warning" />
                      ) : (
                        <CircleInfo className="size-5" />
                      )}
                    </Popover.Trigger>
                    <Popover.Content
                      className="pointer-events-none max-w-md"
                      isNonModal
                      placement="bottom"
                      triggerRef={infoTriggerRef}
                    >
                      <Popover.Dialog className="space-y-2 p-3 text-left text-xs">
                        <div>
                          <Popover.Heading className="text-xs font-semibold">Информация</Popover.Heading>
                          <p className="mt-0.5 text-xs">
                            При клике на график «{metricTitle}» обновятся данные по структуре за выбранный период
                          </p>
                        </div>
                        {hasMismatches ? (
                          <div className="border-t border-border/50 pt-2">
                            <div className="font-semibold text-warning">Несовпадение суммы подкатегорий</div>
                            <p className="mt-0.5">
                              Значение «{metricTitle}» не совпадает с суммой подкатегорий в периодах:
                            </p>
                            <ul className="mt-1 list-inside list-disc space-y-0.5">
                              {childrenSumMismatches.map((mismatch) => (
                                <li key={mismatch.periodLabel}>
                                  {mismatch.periodLabel}: итог {formatValueMillionsFull(mismatch.parentValue)}
                                  {unit ? ` ${unit}` : ''}, сумма подкатегорий{' '}
                                  {formatValueMillionsFull(mismatch.childrenSum)}
                                  {unit ? ` ${unit}` : ''}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </Popover.Dialog>
                    </Popover.Content>
                  </Popover>
                ) : null}
              </div>
              <Card.Description className="mb-2 mt-2">
                {metricTitle} за последние {weekCount} недель
              </Card.Description>
            </Card.Header>
            <Card.Content className="flex flex-col gap-3">
              <div className="flex w-full flex-wrap items-center gap-2 text-muted-foreground">
                <Switch
                  isSelected={showStacked}
                  size="lg"
                  onChange={() => {
                    setShowStacked(!showStacked);
                    setCurrentSlice(-1);
                  }}
                  isDisabled={!stackSeries.length}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <span className="text-sm font-bold">Разбить по категориям</span>
                  </Switch.Content>
                </Switch>
              </div>
              <StackedChart
                chartData={chartDataForView}
                stackSeries={stackSeriesForView}
                selectedPeriodIndex={clampedPeriodIndex}
                unit={unit}
                curveType={lineType}
                hideYAxis={hideYAxis}
                variant={variant}
                onChartClick={(clickIndex) => {
                  if (!sliceFocused) {
                    setSelectedPeriodIndex(clickIndex);
                  }
                }}
              />
              {chartFooter}
            </Card.Content>
          </Card>
        </div>

        <Card className="flex flex-col">
          <Card.Header className="items-center pb-0">
            <Card.Title className="font-bold">
              Структура «{metricTitle}» за {periodRangeLabel}
            </Card.Title>
            <div className="mt-2">
              <Tooltip delay={300}>
                <Tooltip.Trigger
                  aria-label={periodValueFull}
                  className="cursor-default text-lg font-bold text-foreground"
                >
                  <span>{periodValueShort}</span>
                </Tooltip.Trigger>
                <Tooltip.Content placement="top">{periodValueFull}</Tooltip.Content>
              </Tooltip>
            </div>
          </Card.Header>
          <Card.Content className="flex-1 pb-0">
            <RadialChart
              chartData={radialSlices}
              unit={unit}
              legendSelectedIndex={currentSlice}
              onChartClick={(clickIndex) => {
                setCurrentSlice(clickIndex === currentSlice ? -1 : clickIndex);
                setShowStacked(true);
              }}
            />
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
