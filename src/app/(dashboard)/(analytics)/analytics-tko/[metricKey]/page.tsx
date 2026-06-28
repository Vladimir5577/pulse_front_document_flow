'use client';

import { notFound, useParams } from 'next/navigation';

import TkoKpiDetail from '@/features/Analytics/AnalyticsTko/TkoKpiDetail';
import { parseTkoKpiSlug } from '@/features/Analytics/AnalyticsTko/utils/parseTkoMetricKey';

export default function AnalyticsTkoKpiPage() {
  const params = useParams<{ metricKey: string }>();
  const metricKey = parseTkoKpiSlug(params.metricKey);

  if (!metricKey) {
    notFound();
  }

  return <TkoKpiDetail metricKey={metricKey} />;
}
