'use client';

import React from 'react';
import { DebitRadialChartCategories } from './DebitRadialChartCategories';
import { DebitStakedChart } from './DebitStakedChart';
import { DebitStakedChartBranches } from './DebitStakedChartBranches';

export default function AnalyticsDebit() {
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
      <DebitStakedChart />
      <DebitRadialChartCategories />
      <DebitStakedChartBranches />
    </div>
  );
}
