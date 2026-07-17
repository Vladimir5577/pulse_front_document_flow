'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { fetchMyTasks } from '@/redux/myTasks/myTasksThunk';
import { completeBoardCard } from '@/redux/projects/projectsThunkCards';
import { updateBoardCardSubtask } from '@/redux/projects/projectsThunkSubtasks';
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
      await dispatch(fetchMyTasks());
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <Button
      isIconOnly
      variant="ghost"
      size="md"
      isPending={isToggling}
      aria-label={isClosed ? 'Снять отметку выполнения' : 'Отметить выполненной'}
      className={cn(
        'shrink-0',
        isClosed ? 'text-success' : 'text-muted hover:text-foreground',
      )}
      data-my-tasks-complete-trigger=""
      onPointerDown={(e) => e.stopPropagation()}
      onPress={() => void handleToggleComplete()}
    >
      {({ isPending }) =>
        isPending ? (
          <Spinner aria-label="Сохранение" color="accent" size="md" />
        ) : isClosed ? (
          <CircleCheckFill />
        ) : (
          <CircleCheck aria-hidden />
        )
      }
    </Button>
  );
}
