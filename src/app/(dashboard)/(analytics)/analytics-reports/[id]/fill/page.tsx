'use client';

import { useParams } from 'next/navigation';

import { ReportEditView } from '@/features/Analytics/AnalyticsReports/ReportEditView';

export default function AnalyticsReportFillPage() {
  const params = useParams<{ id: string }>();
  const reportId = Number(params.id);

  return <ReportEditView reportId={reportId} />;
}
