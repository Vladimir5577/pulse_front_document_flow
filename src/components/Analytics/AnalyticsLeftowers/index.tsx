'use client';

import React from 'react';
import { BarChartAnalytics } from '@/components/Analytics/BarChart';

const leftoversAdvancesChartData = [
  { month: 'Основной', desktop: 186, mobile: 80 },
  { month: 'Ясиноватая', desktop: 305, mobile: 200 },
  { month: 'Карточный', desktop: 237, mobile: 120 },
  { month: 'Головной', desktop: 73, mobile: 190 },
  { month: 'Полигоны', desktop: 209, mobile: 130 },
  { month: 'Дорожный', desktop: 214, mobile: 140 },
];

const leftoversUnitChartData = [
  { month: 'Донецк', desktop: 186, mobile: 80 },
  { month: 'Мариуполь', desktop: 305, mobile: 200 },
  { month: 'Макеевка', desktop: 237, mobile: 120 },
  { month: 'Шахтерск', desktop: 73, mobile: 190 },
  { month: 'Горловка', desktop: 209, mobile: 130 },
  { month: 'Енакиево', desktop: 214, mobile: 140 },
  { month: 'Амросиевка', desktop: 214, mobile: 140 },
];

export default function AnalyticsDebit() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--grid-gap)]">
      <BarChartAnalytics
        chartData={leftoversAdvancesChartData} chartBarSubstrLength={8}
        title={'Остатки на расчетных счетах'}/>
      <BarChartAnalytics
        chartData={leftoversUnitChartData} chartBarSubstrLength={3}
        title={'Остатки по подразделениям'}/>
    </div>
  );
}
