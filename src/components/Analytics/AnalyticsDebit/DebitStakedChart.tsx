'use client';

import React, { useState } from 'react';
import { Card, Switch } from '@heroui/react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { debitSetVisualBreakdown } from '@/redux/analytics/analyticsSlice';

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

  const [showStacked, setShowStacked] = useState(true);
  const useStacked = Boolean(showStacked && stackSeries?.length);
  const chartDataForView = useStacked ? stackedChartData : twv.map((p) => ({ label: p.label, value: p.value }));
  const stackSeriesForView = useStacked ? stackSeries : undefined;

  return (
    <div className="col-span-1 md:col-span-2 flex flex-col gap-2">
      <Card>
        <Card.Header>
          <Card.Title className="text-xl font-semibold tracking-tight md:text-2xl">
            Дебиторская задолженность
          </Card.Title>
          <Card.Description className="mt-2 mb-2">
            Дебиторская задолженность за последние {twv.length} недель
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-start gap-2 text-muted-foreground">
            <Switch
              isSelected={showStacked}
              size="lg"
              onChange={() => setShowStacked((s) => !s)}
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
            dataKey="value"
            stackSeries={stackSeriesForView}
            selectedPeriodIndex={spi}
            onChartClick={(clickIndex) => {
              dispatch(debitSetVisualBreakdown(clickIndex));
            }}
          />
        </Card.Content>
      </Card>
    </div>
  );
}
