'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { tasksItemRemoved } from '@/redux/tasks/tasksSlice';
import { completeBoardCard } from '@/redux/taskView/thunks/cards';
import { updateBoardCardSubtask } from '@/redux/taskView/thunks/subtasks';
import type { TasksTableItem } from '@/types/features/tasks';

export interface TasksCompleteToggleProps {
  item: TasksTableItem;
  isClosed: boolean;
}

export function TasksCompleteToggle({ item, isClosed }: TasksCompleteToggleProps) {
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
      dispatch(tasksItemRemoved({ kind: item.kind, id: item.id }));
    } catch {
      // apiFetch уже показал тост; без catch это уходило в unhandledrejection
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
