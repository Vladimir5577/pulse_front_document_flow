'use client';

import AnalyticsHeader from '@/features/AnalyticsHeader';
import AnalyticsFinance from '@/features/AnalyticsFinance';

export default function AnalyticsPage() {
  return (
    <>
      <AnalyticsHeader backLinkTitle="" />
      <div className="p-2 md:p-6">
        <AnalyticsFinance />
      </div>
    </>
  );
}
