'use client';

import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { balancesSetCurrentSlice, balancesSetShowStacked } from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';

export function LeftoversRadialChartCategories() {
  const dispatch = useAppDispatch();
  const balances = useAppSelector((state) => state.analytics.visualData?.balances);

  const currentSlice = balances?.currentSlice ?? -1;
  const twv = balances?.areaChartPeriodTotals || [];
  const spi = balances?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = balances?.radialChartCategorySlices || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);
  const periodLabelWithValue = periodLabel ? `${periodLabel} - ${formatValueMillions(periodValue)}` : '';

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура остатков на счетах на {periodLabel}</Card.Title>
        <Card.Description className="mt-2">
          <span className="font-bold text-foreground">
            ${formatValueMillions(periodValue)}
          </span>
        </Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <RadialChart
          chartData={breakdown}
          legendSelectedIndex={currentSlice}
          onChartClick={(clickIndex) => {
            dispatch(balancesSetCurrentSlice(clickIndex === currentSlice ? -1 : clickIndex));
            dispatch(balancesSetShowStacked(true));
          }}
        />
      </Card.Content>
    </Card>
  );
}
