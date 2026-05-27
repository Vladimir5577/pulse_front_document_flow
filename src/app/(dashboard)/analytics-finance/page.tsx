'use client';

import HeaderDashboard from '@/features/HeaderDashboard';
import AnalyticsFinance from '@/features/AnalyticsFinance';

export default function AnalyticsPage() {
  return (
    <>
      <HeaderDashboard backLinkTitle="" />
      <div className="p-2 md:p-6">
        <AnalyticsFinance />
      </div>
    </>
  );
}
