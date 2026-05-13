'use client';

import { Card, Switch } from '@heroui/react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { creditSetCurrentSlice, creditSetShowStacked, creditSetVisualBreakdown } from '@/redux/analytics/analyticsSlice';

export function CreditStakedChart() {
  const dispatch = useAppDispatch();
  const payable = useAppSelector((state) => state.analytics.visualData?.payable);

  const twv = payable?.areaChartPeriodTotals || [];
  const stackedChartData =
    payable?.areaChartStackedPoints ?? twv.map((p) => ({ label: p.label, value: p.value }));
  const stackSeries = payable?.areaChartCategoryStackSeries?.length
    ? payable.areaChartCategoryStackSeries
    : undefined;
  const spi =
    payable?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);
  const showStacked = payable?.showStacked ?? true;

  const useStacked = Boolean(showStacked && stackSeries?.length);
  const chartDataForView = useStacked ? stackedChartData : twv.map((p) => ({ label: p.label, value: p.value }));
  const stackSeriesForView = useStacked ? stackSeries : undefined;

  return (
    <div className="col-span-1 flex flex-col gap-2 md:col-span-2">
      <Card>
        <Card.Header>
          <Card.Title className="text-xl font-semibold tracking-tight md:text-2xl">
            Кредиторская задолженность
          </Card.Title>
          <Card.Description className="mt-2 mb-2">
            Кредиторская задолженность за последние {twv.length} недель
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-start gap-2 text-muted-foreground">
            <Switch
              isSelected={showStacked}
              size="lg"
              onChange={() => {
                dispatch(creditSetShowStacked(!showStacked));
                dispatch(creditSetCurrentSlice(-1));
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
              dispatch(creditSetVisualBreakdown(clickIndex));
            }}
          />
        </Card.Content>
      </Card>
    </div>
  );
}
