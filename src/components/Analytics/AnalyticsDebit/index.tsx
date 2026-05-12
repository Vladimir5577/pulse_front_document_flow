'use client';

import React from 'react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { debitSetVisualBreakdown } from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';

export default function AnalyticsDebit() {
  const dispatch = useAppDispatch();
  const receivable = useAppSelector((state) => state.analytics.visualData?.receivable);

  // Staked chart
  const twv = receivable?.trendWithValues || [];
  const spi = receivable?.breakdown?.selectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = receivable?.breakdown?.data || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);
  const periodLabelWithValue = periodLabel ? `${periodLabel} - ${formatValueMillions(periodValue)}` : '';
  const breakdownLabels = (breakdown || []).reduce((acc:any, cur) => {
    acc[cur.label] = {
      label: cur.label,
      color: cur.fill
    };
    return acc;
  }, {});
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
      <div className="col-span-1 md:col-span-2">
        <StackedChart chartData={twv}
          title={'Дебиторская задолженность'}
          cardDescription={'Дебиторская задолженность за последние ' + twv.length + ' недель'}
          cardFooterDescription={''}
          dataKey="value"
          selectedPeriodIndex={spi}
          onChartClick={(clickIndex) => {
            dispatch(debitSetVisualBreakdown(clickIndex));
          }}
        />
      </div>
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
