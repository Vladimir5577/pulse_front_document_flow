'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsCredit from '@/components/Analytics/AnalyticsCredit';

export default function AnalyticsCreditPage() {

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика" />
      <div className="p-2 md:p-7 max-w-[1300px]">
        <AnalyticsCredit />
      </div>
    </>
  );
}
