'use client';

import React from 'react';
import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppSelector } from '@/redux/hooks';
import { formatValueMillions } from '@/lib/utils';

export function CreditRadialChartCategories() {
  const payable = useAppSelector((state) => state.analytics.visualData?.payable);

  const twv = payable?.areaChartPeriodTotals || [];
  const spi = payable?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = payable?.radialChartCategorySlices || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);
  const periodLabelWithValue = periodLabel ? `${periodLabel} - ${formatValueMillions(periodValue)}` : '';

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура кредиторской задолженности по категориям</Card.Title>
        <Card.Description className="mt-2">{periodLabelWithValue}</Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <RadialChart chartData={breakdown} />
      </Card.Content>
    </Card>
  );
}
