'use client';

import { Button, Popover } from '@heroui/react';
import { useState } from 'react';
import { useAppSelector } from '@/redux/hooks';
import { KanbanStickerMenuLabelsPanel } from '@/features/Projects/ProjectView/Kanban/KanbanSticker/KanbanStickerMenuLabelsPanel';

interface PopoverAddCardLabelProps {
  projectId: number;
  boardId: number;
  cardId: number;
  isDisabled?: boolean;
}

export function PopoverAddCardLabel({
  projectId,
  boardId,
  cardId,
  isDisabled = false,
}: PopoverAddCardLabelProps) {
  const cardLabels = useAppSelector(
    (state) => state.taskView.card.data?.labels ?? [],
  );
  const memberRole = useAppSelector((state) => state.taskView.context.memberRole);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger>
        <Button isDisabled={isDisabled} size="md" variant="primary">
          Добавить метку
        </Button>
      </Popover.Trigger>
      <Popover.Content
        className="!z-40 min-w-[280px] rounded-xl"
        placement="bottom start"
      >
        <Popover.Dialog className="p-3">
          {isOpen ? (
            <KanbanStickerMenuLabelsPanel
              boardId={boardId}
              cardId={cardId}
              cardLabels={cardLabels}
              isDisabled={isDisabled}
              memberRole={memberRole}
              projectId={projectId}
            />
          ) : null}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
