'use client';

import HeaderDashboard from '@/featurers/HeaderDashboard';
import React from 'react';
import AnalyticsTaxLoad from '@/featurers/Analytics/AnayiticsTaxLoad';

export default function AnalyticsTaxLoadPage() {
  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика" />
      <div className="p-2 md:p-6">
        <AnalyticsTaxLoad />
      </div>
    </>
  );
}
