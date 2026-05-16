'use client';

import React from 'react';
import { CreditRadialChartCategories } from './CreditRadialChartCategories';
import { CreditStakedChart } from './CreditStakedChart';

export default function AnalyticsCredit() {
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5 max-w-[1500px]">
      <CreditStakedChart />
      <CreditRadialChartCategories />
    </div>
  );
}
