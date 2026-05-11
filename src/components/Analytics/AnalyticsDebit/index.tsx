'use client';

import React from 'react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { RadialChart } from '@/components/Analytics/RadialChart';
import { useAppSelector } from '@/redux/hooks';

const debitRadialChartData = [
  { browser: 'chrome', visitors: 275 + (Math.random() * 200), fill: 'var(--color-chrome)' },
  { browser: 'safari', visitors: 200 + (Math.random() * 200), fill: 'var(--color-safari)' },
  { browser: 'firefox', visitors: 187 + (Math.random() * 200), fill: 'var(--color-firefox)' },
  { browser: 'edge', visitors: 173 + (Math.random() * 200), fill: 'var(--color-edge)' },
  { browser: 'other', visitors: 90 + (Math.random() * 200), fill: 'var(--color-other)' },
];

const debitRadialChartConfig = {
  visitors: {
    label: 'Visitors',
  },
  chrome: {
    label: 'Бюджетные организации',
    color: '#2563eb',
  },
  safari: {
    label: 'Население',
    color: '#16a34a',
  },
  firefox: {
    label: 'Физические лица',
    color: '#f97316',
  },
  edge: {
    label: 'Юридические лица',
    color: '#a855f7',
  },
  other: {
    label: 'Прочие покупатели',
    color: '#06b6d4',
  },
};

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
  const receivable = useAppSelector((state) => state.analytics.visualData?.analyticsMain.receivable);

  const twv = receivable?.trendWithValues || [];
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5">
      <div className="col-span-1 md:col-span-2">
        <StackedChart chartData={twv}
          dataKey="value"
          title={'Дебиторская задолженность'}
          cardDescription={'Дебиторская задолженность за последние ' + twv.length + ' недель'}
          cardFooterDescription={'Усредненный тренд задолженности +12.4%'}
        />
      </div>
      <RadialChart
        chartData={debitRadialChartData}
        chartConfig={debitRadialChartConfig}
        title={'Дебиторская задолженность за период'} />
      {/*<RadialChart*/}
      {/*  chartData={debitRadialChartDataBranches}*/}
      {/*  chartConfig={debitRadialChartConfigBranches}*/}
      {/*  title={'Дебиторская задолженность по филиалам'} />*/}
    </div>
  );
}
