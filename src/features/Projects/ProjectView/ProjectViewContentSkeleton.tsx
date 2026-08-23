'use client';

import { Skeleton } from '@heroui/react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { isDarkAppTheme, normalizeAppTheme } from '@/lib/theme';
import { KanbanBoardSkeleton } from './Kanban/KanbanBoardSkeleton';

const TAB_SKELETON_COUNT = 1;

export function ProjectViewContentSkeleton() {
  const { resolvedTheme, theme } = useTheme();
  const isDark = isDarkAppTheme(normalizeAppTheme(resolvedTheme ?? theme));
  const skeletonClassName = isDark ? '!bg-foreground/35' : '!bg-foreground/12';

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col gap-1" aria-busy aria-label="Загрузка проекта">
      <div
        aria-hidden
        className="projects-board-toolbar flex h-8 shrink-0 items-center gap-2 px-2 md:px-6"
      >
        <div className="flex min-w-0 flex-1 items-end gap-2">
          <div className="min-w-0 flex-1 border-b border-border">
            {Array.from({ length: TAB_SKELETON_COUNT }, (_, index) => (
              <Skeleton
                key={index}
                className={cn('h-6 w-[150px] shrink-0 rounded', skeletonClassName)}
              />
            ))}
          </div>
          <Skeleton className={cn('size-6 shrink-0 rounded-md', skeletonClassName)} />
        </div>
        <Skeleton className={cn('size-6 shrink-0 rounded-md sm:w-46', skeletonClassName)} />
      </div>
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-auto overflow-y-hidden px-2 md:px-6">
        <KanbanBoardSkeleton />
      </div>
    </div>
  );
}
