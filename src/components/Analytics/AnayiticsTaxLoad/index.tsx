'use client';

import React from 'react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { RadialChart } from '@/components/Analytics/RadialChart';

const taxloadStakedChartData = [
  { month: 'Январь', debit: 80 },
  { month: 'Февраль', debit: 200 },
  { month: 'Март', debit: 120 },
  { month: 'Апрель', debit: 190 },
  { month: 'Май', debit: 130 },
  { month: 'Июнь', debit: 140 },
];

const taxloadRadialChartData = [
  {
    browser: 'chrome',
    visitors: 275 + Math.random() * 200,
    fill: 'var(--color-chrome)',
  },
  {
    browser: 'safari',
    visitors: 200 + Math.random() * 200,
    fill: 'var(--color-safari)',
  },
  {
    browser: 'firefox',
    visitors: 187 + Math.random() * 200,
    fill: 'var(--color-firefox)',
  },
  {
    browser: 'edge',
    visitors: 173 + Math.random() * 200,
    fill: 'var(--color-edge)',
  },
  {
    browser: 'other',
    visitors: 90 + Math.random() * 200,
    fill: 'var(--color-other)',
  },
];

const taxloadRadialChartConfig = {
  visitors: {
    label: 'Visitors',
  },
  chrome: {
    label: 'Бюджетные организации',
    color: 'var(--color-chart-1)',
  },
  safari: {
    label: 'Население',
    color: 'var(--color-chart-2)',
  },
  firefox: {
    label: 'Физические лица',
    color: 'var(--color-chart-3)',
  },
  edge: {
    label: 'Юридические лица',
    color: 'var(--color-chart-4)',
  },
  other: {
    label: 'Прочие покупатели',
    color: 'var(--color-chart-5)',
  },
};

const taxloadRadialChartConfigBranches = {
  chrome: {
    label: 'Донецкий',
    color: 'var(--color-chart-1)',
  },
  safari: {
    label: 'Мариупольский',
    color: 'var(--color-chart-2)',
  },
  firefox: {
    label: 'Макеевский',
    color: 'var(--color-chart-3)',
  },
  edge: {
    label: 'Шахтерский',
    color: 'var(--color-chart-4)',
  },
  other: {
    label: 'Горловский',
    color: 'var(--color-chart-5)',
  },
  other1: { 
    label: 'Енакиевкий',
    color: 'var(--color-chart-5)',
  },
  other2: {
    label: 'Амвросиевский',
    color: 'var(--color-chart-5)',
  },
};

const taxloadRadialChartDataBranches = [
  {
    browser: 'chrome',
    visitors: 275 + Math.random() * 200,
    fill: 'var(--color-chrome)',
  },
  {
    browser: 'safari',
    visitors: 200 + Math.random() * 200,
    fill: 'var(--color-safari)',
  },
  {
    browser: 'firefox',
    visitors: 187 + Math.random() * 200,
    fill: 'var(--color-firefox)',
  },
  {
    browser: 'edge',
    visitors: 173 + Math.random() * 200,
    fill: 'var(--color-edge)',
  },
  {
    browser: 'other',
    visitors: 90 + Math.random() * 200,
    fill: 'var(--color-other)',
  },
];

export default function AnalyticsTaxLoad() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-[var(--grid-gap)] mb-[var(--grid-gap)]">
      <div className="col-span-1 md:col-span-2">
        <StackedChart
          chartData={taxloadStakedChartData}
          title={'Налоговая нагрузка'}
          cardDescription={'Налоговая нагрузка за посление 6 месяцев'}
          cardFooterDescription={'Средний показатель налоговой нагрузки +12.4%'}
        />
      </div>
      <RadialChart
        chartData={taxloadRadialChartData}
        chartConfig={taxloadRadialChartConfig}
        title={'Налоговая нагрузка за период'}
      />
      <RadialChart
        chartData={taxloadRadialChartDataBranches}
        chartConfig={taxloadRadialChartConfigBranches}
        title={'Налоговая нагрузка по филиалам'}
      />
    </div>
  );
}
