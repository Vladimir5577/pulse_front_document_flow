'use client';

import HeaderDashboard from '@/components/HeaderDashboard';
import React from 'react';
import AnalyticsDebit from '@/components/Analytics/AnalyticsDebit';

export default function AnalyticsDebitPage() {

  return (
    <>
      <HeaderDashboard title="Аналитика дебиторки"/>
      <div className="p-2 md:p-7 max-w-[1300px]">
        <AnalyticsDebit />
      </div>
    </>
  );
}
