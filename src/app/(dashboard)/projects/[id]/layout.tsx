'use client';

import type { ReactNode } from 'react';
import { useParams, usePathname } from 'next/navigation';

import ProjectArchive from '@/features/Projects/ProjectArchive';
import ProjectItem from '@/features/Projects/ProjectView';
import { parseBoardKey, parseTaskKey } from '@/features/Projects/utils/projectViewPaths';

/** ProjectItem живёт в layout, чтобы смена board/task в path не remount'ила kanban. */
export default function ProjectIdLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const params = useParams<{ id: string; parts?: string | string[] }>();

  if (pathname.includes('/edit')) {
    return children;
  }

  const id = Number(params.id);
  const parts = Array.isArray(params.parts)
    ? params.parts
    : typeof params.parts === 'string'
      ? [params.parts]
      : [];

  const boardId = parts[0] != null ? parseBoardKey(parts[0]) : null;

  if (boardId != null && parts[1] === 'archive') {
    const archiveTaskId = parts.length === 3 ? parseTaskKey(parts[2]) : null;
    if (parts.length === 2 || archiveTaskId != null) {
      return <ProjectArchive projectId={id} boardId={boardId} taskId={archiveTaskId} />;
    }
  }

  // Legacy `/projects/:id/task-:taskId` — ProjectItem допишет board-.
  if (boardId == null && parts[0] != null) {
    const taskId = parseTaskKey(parts[0]);
    return <ProjectItem id={id} boardId={null} taskId={taskId} />;
  }

  const taskId = parts[1] != null ? parseTaskKey(parts[1]) : null;

  return <ProjectItem id={id} boardId={boardId} taskId={taskId} />;
}
