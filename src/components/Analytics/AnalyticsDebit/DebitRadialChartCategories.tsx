'use client';

import React from 'react';
import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppSelector } from '@/redux/hooks';
import { formatValueMillions } from '@/lib/utils';

export function DebitRadialChartCategories() {
  const receivable = useAppSelector((state) => state.analytics.visualData?.receivable);

  const twv = receivable?.trendWithValues || [];
  const spi = receivable?.breakdown?.selectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = receivable?.breakdown?.data || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);
  const periodLabelWithValue = periodLabel ? `${periodLabel} - ${formatValueMillions(periodValue)}` : '';
  const breakdownLabels = (breakdown || []).reduce((acc: Record<string, { label: string; color: string }>, cur) => {
    acc[cur.label] = {
      label: cur.label,
      color: cur.fill
    };
    return acc;
  }, {});

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура дебиторской задолженности по категориям</Card.Title>
        <Card.Description className="mt-2">{periodLabelWithValue}</Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <RadialChart chartData={breakdown} chartConfig={breakdownLabels} />
      </Card.Content>
    </Card>
  );
}
