'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsLeftowers from '@/components/Analytics/AnalyticsLeftowers';

export default function AnalyticsLeftowersPage() {

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика" />
      <div className="p-2 md:p-7 max-w-[1300px]">
        <AnalyticsLeftowers />
      </div>
    </>
  );
}
