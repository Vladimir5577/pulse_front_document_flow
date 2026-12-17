'use client';

import { useParams } from 'next/navigation';

import { VersionEditorSection } from '@/features/Analytics/AnalyticsSettings/VersionEditorSection';

export default function AnalyticsSettingsBoardVersionPage() {
  const params = useParams<{ id: string; versionId: string }>();
  const boardId = Number(params.id);
  const versionId = Number(params.versionId);

  return <VersionEditorSection boardId={boardId} versionId={versionId} />;
}
