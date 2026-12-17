'use client';

import { useParams } from 'next/navigation';

import { BoardDetailSection } from '@/features/Analytics/AnalyticsSettings/BoardDetailSection';

export default function AnalyticsSettingsBoardDetailPage() {
  const params = useParams<{ id: string }>();
  const boardId = Number(params.id);

  return <BoardDetailSection boardId={boardId} />;
}
