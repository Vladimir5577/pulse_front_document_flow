'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { completeBoardCard } from '@/redux/taskView/thunks/cards';
import { updateBoardCardSubtask } from '@/redux/taskView/thunks/subtasks';
import { fetchTasks } from '@/redux/tasks/tasksThunk';
import type { TaskListItem } from '@/types/features/tasks';

export interface TasksCompleteToggleProps {
  item: TaskListItem;
  isClosed: boolean;
}

export function TasksCompleteToggle({ item, isClosed }: TasksCompleteToggleProps) {
  const dispatch = useAppDispatch();
  const [isToggling, setIsToggling] = useState(false);
  const isArchived = item.isArchived;

  const handleToggleComplete = async () => {
    if (isToggling || isArchived) return;

    setIsToggling(true);
    try {
      if (item.parentId == null) {
        await dispatch(completeBoardCard(item.id));
      } else {
        await dispatch(updateBoardCardSubtask(item.parentId, item.id, { isCompleted: !isClosed }));
      }
      void dispatch(fetchTasks());
    } finally {
      setIsToggling(false);
    }
  };

  const label = isArchived
    ? isClosed
      ? 'Задача выполнена (в архиве)'
      : 'Задача в архиве'
    : isClosed
      ? 'Снять отметку выполнения'
      : 'Отметить выполненной';
  const tooltip = isArchived
    ? isClosed
      ? 'Задача выполнена (в архиве)'
      : 'Задача в архиве'
    : isClosed
      ? 'Задача выполнена'
      : 'Отметить выполненной';

  return (
    <ButtonIcon
      label={label}
      tooltip={tooltip}
      variant="ghost"
      size="md"
      isDisabled={isArchived}
      isPending={isToggling}
      className={cn(
        'shrink-0',
        isClosed ? 'text-success' : 'text-muted hover:text-foreground',
      )}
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
