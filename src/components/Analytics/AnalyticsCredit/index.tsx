'use client';

import React from 'react';
import { Card } from '@heroui/react';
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
    color: '#2563eb',
  },
  safari: {
    label: 'Работы по полигонам',
    color: '#16a34a',
  },
  firefox: {
    label: 'Услуги по обращению с ТКО',
    color: '#f97316',
  },
  edge: {
    label: 'Прочие расходы',
    color: '#a855f7',
  }
};

export default function AnalyticsCredit() {
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5">
      <div className="col-span-2">
        {/*<StackedChart chartData={creditStakedChartData} />*/}
      </div>
      <Card className="flex flex-col">
        <Card.Header className="items-center pb-0">
          <Card.Title>Кредиторская задолженность</Card.Title>
        </Card.Header>
        <Card.Content className="flex-1 pb-0">
          <RadialChart chartData={creditRadialChartData} chartConfig={creditRadialChartConfig} />
        </Card.Content>
        <Card.Footer className="flex-col gap-2 text-sm">
          <div className="flex items-center gap-2 font-medium leading-none">
            Авансы внесенные покупателями: 56 млн.
          </div>
        </Card.Footer>
      </Card>
    </div>
  );
}
