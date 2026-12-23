'use client';

import { Suspense } from 'react';

import AnalyticsReports from '@/features/Analytics/AnalyticsReports';

export default function AnalyticsReportsPage() {
  return (
    <Suspense fallback={null}>
      <AnalyticsReports />
    </Suspense>
  );
}
