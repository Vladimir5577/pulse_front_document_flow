'use client';

import React from 'react';
import { LeftoversRadialChartCategories } from './LeftoversRadialChartCategories';
import { LeftoversStakedChart } from './LeftoversStakedChart';
import { LeftoversStakedChartBranches } from './LeftoversStakedChartBranches';

export default function AnalyticsLeftovers() {
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
      <LeftoversStakedChart />
      <LeftoversRadialChartCategories />
      <LeftoversStakedChartBranches />
    </div>
  );
}
