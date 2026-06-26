'use client';

import { Skeleton } from '@heroui/react';
import { Kanban } from '@heroui-pro/react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { isDarkAppTheme, normalizeAppTheme } from '@/lib/theme';
import {
  KANBAN_COLUMN_BORDER_WIDTH_PX,
  resolveColumnAccentSurfacePair,
  type KanbanColorKey,
} from '../../utils/columnColor';

const SKELETON_COLUMN_COLORS: KanbanColorKey[] = [
  'bg-success',
  'bg-primary',
  'bg-warning',
  'bg-danger',
];

function KanbanColumnSkeleton({ colorKey }: { colorKey: KanbanColorKey }) {
  const { resolvedTheme, theme } = useTheme();
  const isDark = isDarkAppTheme(normalizeAppTheme(resolvedTheme ?? theme));
  const { accent, surface } = resolveColumnAccentSurfacePair(colorKey, isDark);
  const skeletonClassName = isDark ? '!bg-foreground/35' : '!bg-foreground/12';
  const emptySkeletonClassName = isDark ? '!bg-foreground/18' : '!bg-foreground/8';

  return (
    <div className="group relative h-full min-h-0 min-w-0 pt-2">
      <Kanban.Column
        className={cn(
          'h-full min-h-0 gap-0 overflow-hidden border-r-0 border-b-0 border-l-0 rounded-t-xl rounded-b-2xl pt-0',
          isDark
            ? 'shadow-[inset_0_0_0_1px_rgb(255_255_255/6%)]'
            : 'shadow-[inset_0_0_0_1px_rgb(16_24_40/6%)]',
        )}
        style={{
          backgroundColor: surface,
          borderTop: `${KANBAN_COLUMN_BORDER_WIDTH_PX}px solid ${accent}`,
        }}
      >
        <Kanban.ColumnHeader
          aria-hidden
          className="shrink-0 !rounded-none !bg-transparent px-3 py-2.5"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Skeleton
              className={cn('h-[0.9375rem] w-[100px] max-w-[135px] rounded', skeletonClassName)}
            />
          </span>
          <Skeleton className={cn('h-4 w-4 shrink-0 rounded', skeletonClassName)} />
          <Kanban.ColumnActions className="flex items-center gap-1.5 !opacity-100">
            <Skeleton className={cn('size-[25px] shrink-0 rounded-md', skeletonClassName)} />
            <Skeleton className={cn('size-[25px] shrink-0 rounded-md', skeletonClassName)} />
          </Kanban.ColumnActions>
        </Kanban.ColumnHeader>
        <Kanban.ColumnBody className="!min-h-0 rounded-t-none rounded-b-2xl !bg-transparent">
          <div className="flex w-full justify-center py-6">
            <Skeleton className={cn('h-3.5 w-[4.5rem] rounded', emptySkeletonClassName)} />
          </div>
        </Kanban.ColumnBody>
      </Kanban.Column>
    </div>
  );
}

export function KanbanBoardSkeleton() {
  return (
    <div className="h-full w-max min-w-full pr-3">
      <Kanban
        hideScrollBar
        isEnabled={false}
        aria-busy
        aria-label="Загрузка доски"
        className="h-full items-stretch !overflow-x-visible overflow-visible ![grid-auto-columns:minmax(300px,300px)] [grid-auto-rows:1fr]"
      >
        {SKELETON_COLUMN_COLORS.map((colorKey) => (
          <KanbanColumnSkeleton key={colorKey} colorKey={colorKey} />
        ))}
      </Kanban>
    </div>
  );
}
