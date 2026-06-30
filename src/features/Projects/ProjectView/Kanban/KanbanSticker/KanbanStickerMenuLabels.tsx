'use client';

import { Popover } from '@heroui/react';
import { useMemo } from 'react';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { useAppSelector } from '@/redux/hooks';
import { selectBoardItems } from '@/redux/projects/selectors/projectsSelector';
import { KanbanStickerMenuLabelsPanel } from './KanbanStickerMenuLabelsPanel';

export interface KanbanStickerLabelsTask {
  id: number;
  title: string;
}

export type OpenStickerLabels = (task: KanbanStickerLabelsTask, triggerElement: Element) => void;

interface KanbanStickerMenuLabelsProps {
  task: KanbanStickerLabelsTask | null;
  triggerElement: Element | null;
  onOpenChange: (open: boolean) => void;
}

export function KanbanStickerMenuLabels({
  task,
  triggerElement,
  onOpenChange,
}: KanbanStickerMenuLabelsProps) {
  const projectId = useAppSelector((state) => state.projects.view.data?.id);
  const boardId = useAppSelector((state) => state.projects.boardView.data?.id);
  const boardItems = useAppSelector(selectBoardItems);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);

  const triggerRef = useMemo(
    () => ({ current: triggerElement }) as React.RefObject<Element | null>,
    [triggerElement],
  );

  const { resolvedTask, cardLabels } = useMemo(() => {
    if (!task) return { resolvedTask: null, cardLabels: [] };
    const boardItem = boardItems.find((item) => item.id === task.id);
    return {
      resolvedTask: boardItem ?? task,
      cardLabels: boardItem?.labels ?? [],
    };
  }, [boardItems, task]);

  const canEdit = isActionAllowed('card_edit', memberRole);

  const closePopover = () => {
    onOpenChange(false);
  };

  if (!resolvedTask || projectId == null || boardId == null) {
    return null;
  }

  return (
    <>
      {task && triggerElement ? (
        <Popover isOpen onOpenChange={(open) => !open && closePopover()}>
          <Popover.Trigger aria-hidden className="pointer-events-none sr-only" tabIndex={-1}>
            <span />
          </Popover.Trigger>
          <Popover.Content
            triggerRef={triggerRef}
            className="!z-40 min-w-[280px] rounded-xl"
            placement="bottom start"
            data-kanban-card-sticker-popover=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <Popover.Dialog
              aria-label={`Метки задачи «${resolvedTask.title}»`}
              className="p-3"
            >
              <KanbanStickerMenuLabelsPanel
                boardId={boardId}
                cardId={resolvedTask.id}
                cardLabels={cardLabels}
                isDisabled={!canEdit}
                projectId={projectId}
              />
            </Popover.Dialog>
          </Popover.Content>
        </Popover>
      ) : null}
    </>
  );
}
