'use client';

import React from 'react';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppSelector } from '@/redux/hooks';
import { formatValueMillions } from '@/lib/utils';
import { DebitStakedChart } from './DebitStakedChart';

export default function AnalyticsDebit() {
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
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
      <DebitStakedChart />
      <RadialChart
        chartData={breakdown}
        chartConfig={breakdownLabels}
        periodLabel={periodLabelWithValue}
        title={'Структура дебиторской задолженности по категориям'} />
      <div className="flex grayscale opacity-45">
        <RadialChart
          chartData={[]}
          chartConfig={{}}
          title={'Структура дебиторской задолженности по филиалам'} />
      </div>
    </div>
  );
}
