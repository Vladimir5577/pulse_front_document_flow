'use client';

import React from 'react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { debitSetVisualBreakdown } from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';

const debitRadialChartConfigBranches = {
  chrome: {
    label: 'Донецкий',
    color: '#2563eb',
  },
  safari: {
    label: 'Мариупольский',
    color: '#16a34a',
  },
  firefox: {
    label: 'Макеевский',
    color: '#f97316',
  },
  edge: {
    label: 'Шахтерский',
    color: '#a855f7',
  },
  other: {
    label: 'Горловский',
    color: '#06b6d4',
  },
  other1: {
    label: 'Енакиевкий',
    color: '#e11d48',
  },
  other2: {
    label: 'Амвросиевский',
    color: '#f59e0b',
  },
};

const debitRadialChartDataBranches = [
  { browser: 'chrome', visitors: 275 + (Math.random() * 200), fill: 'var(--color-chrome)' },
  { browser: 'safari', visitors: 200 + (Math.random() * 200), fill: 'var(--color-safari)' },
  { browser: 'firefox', visitors: 187 + (Math.random() * 200), fill: 'var(--color-firefox)' },
  { browser: 'edge', visitors: 173 + (Math.random() * 200), fill: 'var(--color-edge)' },
  { browser: 'other', visitors: 90 + (Math.random() * 200), fill: 'var(--color-other)' },
];

export default function AnalyticsDebit() {
  const dispatch = useAppDispatch();
  const receivable = useAppSelector((state) => state.analytics.visualData?.receivable);

  const twv = receivable?.trendWithValues || [];
  const breakdown = receivable?.breakdown?.data || [];
  const periodIndex = receivable?.breakdown?.periodIndex ?? Math.max(twv.length - 1, 0);
  const periodLabel = twv[periodIndex]?.label ?? '';
  const periodValue = Number(twv[periodIndex]?.value ?? 0);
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
          dataKey="value"
          selectedIndex={periodIndex}
          onChartClick={(clickIndex) => {
            dispatch(debitSetVisualBreakdown(clickIndex));
          }}
          title={'Дебиторская задолженность'}
          cardDescription={'Дебиторская задолженность за последние ' + twv.length + ' недель'}
          cardFooterDescription={'Усредненный тренд задолженности +12.4%'}
        />
      </div>
      <RadialChart
        chartData={breakdown}
        chartConfig={breakdownLabels}
        periodLabel={periodLabelWithValue}
        title={'Структура дебиторской задолженности по категориям'} />
      <div className="flex grayscale opacity-45">
        <RadialChart
          chartData={debitRadialChartDataBranches}
          chartConfig={debitRadialChartConfigBranches}
          title={'Структура дебиторской задолженности по филиалам'} />
      </div>
    </div>
  );
}
