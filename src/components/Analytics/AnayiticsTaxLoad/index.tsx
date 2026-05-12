'use client';

import React from 'react';
import { Card } from '@heroui/react';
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

const taxloadRadialChartConfigBranches = {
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
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-4 md:gap-5">
      <div className="col-span-1 md:col-span-2">
        {/*<StackedChart*/}
        {/*  chartData={taxloadStakedChartData}*/}
        {/*  title={'Налоговая нагрузка'}*/}
        {/*  cardDescription={'Налоговая нагрузка за посление 6 месяцев'}*/}
        {/*  cardFooterDescription={'Средний показатель налоговой нагрузки +12.4%'}*/}
        {/*/>*/}
      </div>
      <Card className="flex flex-col">
        <Card.Header className="items-center pb-0">
          <Card.Title>Налоговая нагрузка за период</Card.Title>
        </Card.Header>
        <Card.Content className="flex-1 pb-0">
          <RadialChart chartData={taxloadRadialChartData} chartConfig={taxloadRadialChartConfig} />
        </Card.Content>
      </Card>
      <Card className="flex flex-col">
        <Card.Header className="items-center pb-0">
          <Card.Title>Налоговая нагрузка по филиалам</Card.Title>
        </Card.Header>
        <Card.Content className="flex-1 pb-0">
          <RadialChart chartData={taxloadRadialChartDataBranches} chartConfig={taxloadRadialChartConfigBranches} />
        </Card.Content>
      </Card>
    </div>
  );
}
