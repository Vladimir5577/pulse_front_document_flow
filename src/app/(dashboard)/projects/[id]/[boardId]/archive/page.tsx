'use client';

import { use } from 'react';

import ProjectArchive from '@/features/Projects/ProjectArchive';

export default function ProjectBoardArchivePage({
  params,
}: {
  params: Promise<{ id: string; boardId: string }>;
}) {
  const { id, boardId } = use(params);

  return <ProjectArchive projectId={Number(id)} boardId={Number(boardId)} />;
}
