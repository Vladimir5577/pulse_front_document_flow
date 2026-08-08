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

  if (boardId != null && parts[1] === 'archive' && parts.length === 2) {
    return <ProjectArchive projectId={id} boardId={boardId} />;
  }

  // `/projects/:id/task-:taskId` — задача на первой доске без board-сегмента
  if (boardId == null && parts[0] != null) {
    const taskId = parseTaskKey(parts[0]);
    return <ProjectItem id={id} boardId={null} taskId={taskId} />;
  }

  const taskId = parts[1] != null ? parseTaskKey(parts[1]) : null;

  return <ProjectItem id={id} boardId={boardId} taskId={taskId} />;
}
