'use client';

import { useParams } from 'next/navigation';

import { ReportDetailView } from '@/features/Analytics/AnalyticsReports/ReportDetailView';

export default function AnalyticsReportDetailPage() {
  const params = useParams<{ id: string }>();
  const reportId = Number(params.id);

  return <ReportDetailView reportId={reportId} />;
}
