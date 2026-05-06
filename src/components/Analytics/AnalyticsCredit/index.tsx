'use client';

import React from 'react';
import { StackedChart } from '@/components/Analytics/StackedChart';
import { RadialChart } from '@/components/Analytics/RadialChart';

const creditStakedChartData = [
  { month: 'Январь', debit: 230 },
  { month: 'Февраль', debit: 200 },
  { month: 'Март', debit: 120 },
  { month: 'Апрель', debit: 190 },
  { month: 'Май', debit: 130 },
  { month: 'Июнь', debit: 140 },
];

const creditRadialChartData = [
  { browser: 'chrome', visitors: 275 + (Math.random() * 200), fill: 'var(--color-chrome)' },
  { browser: 'safari', visitors: 200 + (Math.random() * 200), fill: 'var(--color-safari)' },
  { browser: 'firefox', visitors: 187 + (Math.random() * 200), fill: 'var(--color-firefox)' },
  { browser: 'edge', visitors: 173 + (Math.random() * 200), fill: 'var(--color-edge)' }
];

const creditRadialChartConfig = {
  chrome: {
    label: 'Задолженность по ГСМ',
    color: 'var(--color-chart-1)',
  },
  safari: {
    label: 'Работы по полигонам',
    color: 'var(--color-chart-2)',
  },
  firefox: {
    label: 'Услуги по обращению с ТКО',
    color: 'var(--color-chart-3)',
  },
  edge: {
    label: 'Прочие расходы',
    color: 'var(--color-chart-4)',
  }
};

export default function AnalyticsCredit() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-[var(--grid-gap)] mb-[var(--grid-gap)]">
      <div className="col-span-2">
        <StackedChart chartData={creditStakedChartData} title={'Кредиторская задолженность'}/>
      </div>
      <RadialChart
        chartData={creditRadialChartData}
        chartConfig={creditRadialChartConfig}
        title={'Кредиторская задолженность'}
        advancesTitle={'Авансы внесенные покупателями'}/>
    </div>
  );
}
