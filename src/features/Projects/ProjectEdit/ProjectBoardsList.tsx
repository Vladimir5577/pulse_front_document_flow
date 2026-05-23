'use client';

import { ChevronRight, LayoutHeaderColumns } from '@gravity-ui/icons';
import Link from 'next/link';

import { formatDateTime } from '@/lib/utils';
import type { ProjectBoard } from '@/types/features/projects';

interface ProjectBoardsListProps {
  projectId: number;
  boards: ProjectBoard[];
  isProjectAdmin: boolean;
}

export function ProjectBoardsList({ projectId, boards, isProjectAdmin }: ProjectBoardsListProps) {
  if (boards.length === 0) {
    return (
      <p className="text-muted text-sm">
        {isProjectAdmin
          ? 'Нет досок в проекте.'
          : 'У вас пока нет назначенных задач. Доски появятся, когда вам их назначат.'}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-separator rounded-lg border border-separator">
      {boards.map((board) => {
        const href =
          boards[0]?.id === board.id
            ? `/projects/${projectId}`
            : `/projects/${projectId}?board=${board.id}`;

        return (
          <li key={board.id}>
            <Link
              href={href}
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-default/40"
            >
              <LayoutHeaderColumns className="text-accent size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-foreground font-medium">{board.title}</p>
                <p className="text-muted text-sm">
                  Обновлено: {formatDateTime(board.updatedAt)}
                </p>
              </div>
              <ChevronRight className="text-muted size-4 shrink-0" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
