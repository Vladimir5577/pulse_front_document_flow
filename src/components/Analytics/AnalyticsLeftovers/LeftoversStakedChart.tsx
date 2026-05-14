'use client';

import { Xmark } from '@gravity-ui/icons';
import { Card, Switch } from '@heroui/react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { IconButton } from '@/components/AppSidebar/IconButton';
import type { StackedChartDatum } from '@/types/charts';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  balancesSetCurrentSlice,
  balancesSetShowStacked,
  balancesSetVisualBreakdown,
} from '@/redux/analytics/analyticsSlice';

export function LeftoversStakedChart() {
  const dispatch = useAppDispatch();
  const balances = useAppSelector((state) => state.analytics.visualData?.balances);

  const twv = balances?.areaChartPeriodTotals || [];
  const stackedChartData =
    balances?.areaChartStackedPoints ?? twv.map((p) => ({ label: p.label, value: p.value }));
  const stackSeries = balances?.areaChartCategoryStackSeries?.length
    ? balances.areaChartCategoryStackSeries
    : undefined;
  const spi = balances?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);
  const currentSlice = balances?.currentSlice ?? -1;
  const showStacked = balances?.showStacked ?? true;

  const useStacked = Boolean(showStacked && stackSeries?.length);
  const baseChartData = useStacked ? stackedChartData : twv.map((p) => ({ label: p.label, value: p.value }));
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
        value: row.value,
        [key]: row[key],
      };
    }) : (baseChartData as StackedChartDatum[]);

  const stackSeriesForView = sliceFocused ? [baseStackSeries![currentSlice]] : baseStackSeries;

  return (
    <div className="col-span-1 flex flex-col gap-2 md:col-span-2">
      <Card className="min-h-full">
        <Card.Header>
          <Card.Title className="text-xl leading-7 font-semibold tracking-tight md:text-2xl">
            Остатки на счетах
            {sliceFocused ? (
              <div>
                {baseStackSeries![currentSlice].name}
                <IconButton
                  label="Сбросить выбор филиала"
                  tooltip="Сбросить выбор филиала"
                  size="sm"
                  variant="tertiary"
                  className="ml-2 text-danger bg-danger/10 active:bg-danger/15"
                  onPress={() => {
                    dispatch(balancesSetCurrentSlice(-1));
                  }}
                >
                  <Xmark className="size-4" />
                </IconButton>
              </div>
            ) : null}
          </Card.Title>
          <Card.Description className="mt-2 mb-2">Остатки на счетах за последние {twv.length} недель</Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <div className="flex w-full flex-wrap items-center gap-2 text-muted-foreground">
            <Switch
              isSelected={showStacked}
              size="lg"
              onChange={() => {
                dispatch(balancesSetShowStacked(!showStacked));
                dispatch(balancesSetCurrentSlice(-1));
              }}
              isDisabled={!stackSeries?.length}
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="font-bold text-sm">Разбить по филиалам</span>
            </Switch>
          </div>
          <StackedChart
            chartData={chartDataForView}
            stackSeries={stackSeriesForView}
            selectedPeriodIndex={spi}
            onChartClick={(clickIndex) => {
              if (!sliceFocused) {
                dispatch(balancesSetVisualBreakdown(clickIndex));
              }
            }}
          />
        </Card.Content>
      </Card>
    </div>
  );
}
