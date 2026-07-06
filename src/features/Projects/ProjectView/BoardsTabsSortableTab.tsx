'use client';

import { useSortable } from '@dnd-kit/react/sortable';
import { Tabs, Tooltip } from '@heroui/react';
import type { Ref } from 'react';
import { BoardMoveButtons } from './BoardMoveButtons';
import { BoardsTabsMenu } from './BoardsTabsMenu';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { ProjectBoard } from '@/types/features/projects';

export interface BoardsTabsTabProps {
  board: ProjectBoard;
  index: number;
  boardsCount: number;
  projectId: number;
  isBusy: boolean;
  isSelected: boolean;
  onReorderToIndex: (boardId: number, newIndex: number) => void;
}

interface BoardsTabsTabViewProps extends BoardsTabsTabProps {
  tabRef?: Ref<HTMLDivElement>;
  isDragging?: boolean;
  canDrag?: boolean;
}

function BoardsTabsTabView({
  board,
  index,
  boardsCount,
  projectId,
  isBusy,
  isSelected,
  onReorderToIndex,
  tabRef,
  isDragging = false,
  canDrag = false,
}: BoardsTabsTabViewProps) {
  return (
    <Tabs.Tab
      ref={tabRef}
      id={String(board.id)}
      className={cn(
        'group relative inline-flex w-fit min-w-[150px] max-w-[150px] shrink-0 items-center justify-between gap-1 overflow-visible px-2 hover:!opacity-100',
        canDrag && 'touch-none active:cursor-grabbing',
        isDragging && 'opacity-50',
      )}
    >
      <BoardMoveButtons
        canMoveLeft={index > 0}
        canMoveRight={index < boardsCount - 1}
        onMoveLeft={() => onReorderToIndex(board.id, index - 1)}
        onMoveRight={() => onReorderToIndex(board.id, index + 1)}
        isActiveBoard={isSelected}
      />
      <Tooltip delay={300} isDisabled={board.title.length < 14}>
        <Tooltip.Trigger
          aria-label={board.title}
          className="min-w-0 flex-1 cursor-pointer"
          render={(props) => (
            <span {...props} className={cn('block min-w-0 truncate', props.className)} />
          )}
        >
          {board.title}
        </Tooltip.Trigger>
        <Tooltip.Content placement="top">{board.title}</Tooltip.Content>
      </Tooltip>
      <BoardsTabsMenu
        board={board}
        projectId={projectId}
        isBusy={isBusy}
        isSelected={isSelected}
      />
      <Tabs.Indicator />
    </Tabs.Tab>
  );
}

/** Вкладка без dnd-kit — для мобайла. */
export function BoardsTabsTab(props: BoardsTabsTabProps) {
  return <BoardsTabsTabView {...props} />;
}

/** Вкладка с drag-and-drop — для десктопа. */
export function BoardsTabsSortableTab(props: BoardsTabsTabProps) {
  const { board, index } = props;
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canReorder = isActionAllowed('board_edit', memberRole);

  const { ref, isDragging } = useSortable({
    id: board.id,
    index,
    type: 'board',
    accept: 'board',
    group: 'project-boards',
    disabled: !canReorder,
    transition: { duration: 100 },
  });

  return (
    <BoardsTabsTabView
      {...props}
      tabRef={ref}
      isDragging={isDragging}
      canDrag={canReorder}
    />
  );
}
