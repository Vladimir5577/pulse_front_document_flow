'use client';

import { Suspense } from 'react';

import { MetricsSection } from '@/features/Analytics/AnalyticsSettings/MetricsSection';

export default function AnalyticsSettingsMetricsPage() {
  return (
    <Suspense fallback={null}>
      <MetricsSection />
    </Suspense>
  );
}
