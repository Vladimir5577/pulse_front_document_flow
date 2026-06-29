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
    <div className="flex h-[calc(100dvh-4rem)] flex-col gap-1 p-2 md:px-6" aria-busy aria-label="Загрузка проекта">
      <div
        aria-hidden
        className="projects-board-toolbar flex shrink-0 items-center gap-2 rounded-xl pb-2"
      >
        <div className="flex min-w-0 flex-1 gap-8 border-b border-border pb-px">
          {Array.from({ length: TAB_SKELETON_COUNT }, (_, index) => (
            <Skeleton
              key={index}
              className={cn('h-[31px] w-[150px] shrink-0 rounded', skeletonClassName)}
            />
          ))}
        </div>
        <Skeleton className={cn('ml-3 size-8 shrink-0 rounded-md', skeletonClassName)} />
        <Skeleton className={cn('size-8 shrink-0 rounded-md sm:w-46', skeletonClassName)} />
      </div>
      <div className="app-scrollbar min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <KanbanBoardSkeleton />
      </div>
    </div>
  );
}
