'use client';

import { useParams } from 'next/navigation';

import { ReportCreateView } from '@/features/Analytics/AnalyticsReports/ReportCreateView';

export default function AnalyticsReportNewPage() {
  const params = useParams<{ boardId: string }>();
  const boardId = Number(params.boardId);

  return <ReportCreateView boardId={boardId} />;
}
