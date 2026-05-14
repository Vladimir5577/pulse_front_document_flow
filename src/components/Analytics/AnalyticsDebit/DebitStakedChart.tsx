'use client';

import { Card, Switch } from '@heroui/react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import type { StackedChartDatum } from '@/types/charts';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  debitSetCurrentSlice,
  debitSetShowStacked,
  debitSetVisualBreakdown,
} from '@/redux/analytics/analyticsSlice';
import { IconButton } from '@/components/AppSidebar/IconButton';
import { Xmark } from '@gravity-ui/icons';

export function DebitStakedChart() {
  const dispatch = useAppDispatch();
  const receivable = useAppSelector((state) => state.analytics.visualData?.receivable);

  const twv = receivable?.areaChartPeriodTotals || [];
  const stackedChartData =
    receivable?.areaChartStackedPoints ?? twv.map((p) => ({ label: p.label, value: p.value }));
  const stackSeries = receivable?.areaChartCategoryStackSeries?.length
    ? receivable.areaChartCategoryStackSeries
    : undefined;
  const spi =
    receivable?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);
  const currentSlice = receivable?.currentSlice ?? -1;
  const showStacked = receivable?.showStacked ?? true;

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
    <div className="col-span-1 md:col-span-2 flex flex-col gap-2">
      <Card className="min-h-full">
        <Card.Header>
          <Card.Title className="text-xl leading-7 font-semibold tracking-tight md:text-2xl">
            Дебиторская задолженность
            {sliceFocused ? <div>
              {baseStackSeries![currentSlice].name}
              <IconButton
                label="Сбросить выбор категории"
                tooltip="Сбросить выбор категории"
                size="sm"
                variant="tertiary"
                className="ml-2 text-danger bg-danger/10 active:bg-danger/15"
                onPress={() => {
                  dispatch(debitSetCurrentSlice(-1));
                }}
              >
                <Xmark className="size-4" />
              </IconButton></div> : null}
          </Card.Title>
          <Card.Description className="mt-2 mb-2">
            Дебиторская задолженность за последние {twv.length} недель
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <div className="flex w-full flex-wrap items-center gap-2 text-muted-foreground">
            <Switch
              isSelected={showStacked}
              size="lg"
              onChange={() => {
                dispatch(debitSetShowStacked(!showStacked));
                dispatch(debitSetCurrentSlice(-1));
              }}
              isDisabled={!stackSeries?.length}
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="font-bold text-sm">Разбить по категориям</span>
            </Switch>
          </div>
          <StackedChart
            chartData={chartDataForView}
            stackSeries={stackSeriesForView}
            selectedPeriodIndex={spi}
            onChartClick={(clickIndex) => {
              if (!sliceFocused) {
                dispatch(debitSetVisualBreakdown(clickIndex));
              }
            }}
          />
        </Card.Content>
      </Card>
    </div>
  );
}
