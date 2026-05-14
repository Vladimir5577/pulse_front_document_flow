'use client';

import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { creditSetCurrentSlice, creditSetShowStacked } from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';
import React from 'react';

export function CreditRadialChartCategories() {
  const dispatch = useAppDispatch();
  const payable = useAppSelector((state) => state.analytics.visualData?.payable);

  const currentSlice = payable?.currentSlice ?? -1;
  const twv = payable?.areaChartPeriodTotals || [];
  const spi = payable?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = payable?.radialChartCategorySlices || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);
  const periodLabelWithValue = periodLabel ? `${periodLabel} - ${formatValueMillions(periodValue)}` : '';

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура кредиторской задолженности на&nbsp;{periodLabel}</Card.Title>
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
            dispatch(creditSetCurrentSlice(clickIndex === currentSlice ? -1 : clickIndex));
            dispatch(creditSetShowStacked(true));
          }}
        />
      </Card.Content>
    </Card>
  );
}
