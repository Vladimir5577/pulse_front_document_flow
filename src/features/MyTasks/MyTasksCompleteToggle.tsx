'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { myTasksItemRemoved } from '@/redux/myTasks/myTasksSlice';
import { completeBoardCard } from '@/redux/projects/thunks/cards';
import { updateBoardCardSubtask } from '@/redux/projects/thunks/subtasks';
import type { MyTasksTableItem } from '@/types/features/myTasks';

export interface MyTasksCompleteToggleProps {
  item: MyTasksTableItem;
  isClosed: boolean;
}

export function MyTasksCompleteToggle({ item, isClosed }: MyTasksCompleteToggleProps) {
  const dispatch = useAppDispatch();
  const [isToggling, setIsToggling] = useState(false);

  const handleToggleComplete = async () => {
    if (isToggling) return;

    setIsToggling(true);
    try {
      if (item.kind === 'card') {
        await dispatch(completeBoardCard(item.cardId));
      } else {
        await dispatch(
          updateBoardCardSubtask(item.cardId, item.id, { isCompleted: !isClosed }),
        );
      }
      dispatch(myTasksItemRemoved({ kind: item.kind, id: item.id }));
    } finally {
      setIsToggling(false);
    }
  };

  const label = isClosed ? 'Снять отметку выполнения' : 'Отметить выполненной';
  const tooltip = isClosed ? 'Задача выполнена' : 'Отметить выполненной';

  return (
    <ButtonIcon
      label={label}
      tooltip={tooltip}
      variant="ghost"
      size="md"
      isPending={isToggling}
      className={cn(
        'shrink-0',
        isClosed ? 'text-success' : 'text-muted hover:text-foreground',
      )}
      data-my-tasks-complete-trigger=""
      onPointerDown={(e) => e.stopPropagation()}
      onPress={() => void handleToggleComplete()}
    >
      {isToggling ? (
        <Spinner aria-label="Сохранение" color="accent" size="md" />
      ) : isClosed ? (
        <CircleCheckFill />
      ) : (
        <CircleCheck aria-hidden />
      )}
    </ButtonIcon>
  );
}
