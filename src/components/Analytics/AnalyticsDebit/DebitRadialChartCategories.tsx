'use client';

import React from 'react';
import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { debitSetCurrentSlice, debitSetShowStacked } from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';

export function DebitRadialChartCategories() {
  const dispatch = useAppDispatch();
  const receivable = useAppSelector((state) => state.analytics.visualData?.receivable);

  const currentSlice = receivable?.currentSlice ?? -1;
  const twv = receivable?.areaChartPeriodTotals || [];
  const spi =
    receivable?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = receivable?.radialChartCategorySlices || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура дебиторской задолженности на&nbsp;{periodLabel}</Card.Title>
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
            dispatch(debitSetCurrentSlice(clickIndex === currentSlice ? -1 : clickIndex));
            dispatch(debitSetShowStacked(true));
          }}
        />
      </Card.Content>
    </Card>
  );
}
