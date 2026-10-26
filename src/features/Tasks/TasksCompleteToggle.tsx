'use client';

import { CircleCheck, CircleCheckFill } from '@gravity-ui/icons';
import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { completeBoardCard } from '@/redux/taskView/thunks/cards';
import { updateBoardCardSubtask } from '@/redux/taskView/thunks/subtasks';
import { fetchTasks } from '@/redux/tasks/tasksThunk';
import type { TaskListItem } from '@/types/features/tasks';

export interface TasksCompleteToggleProps {
  item: TaskListItem;
  /** Состояние из списка (`completedAt`). */
  isClosed: boolean;
  /** Ожидаемое состояние, пока идёт запрос; `null` — запроса нет. */
  pendingClosed: boolean | null;
  onPendingChange: (pendingClosed: boolean | null) => void;
}

export function TasksCompleteToggle({
  item,
  isClosed: isClosedFromList,
  pendingClosed,
  onPendingChange,
}: TasksCompleteToggleProps) {
  const dispatch = useAppDispatch();
  // Отметка видна сразу, без спиннера; держится до обновлённого списка,
  // при ошибке сети (apiFetch покажет toast) возвращается прежняя.
  const isToggling = pendingClosed !== null;
  const isClosed = pendingClosed ?? isClosedFromList;

  const handleToggleComplete = async () => {
    if (isToggling) return;

    onPendingChange(!isClosedFromList);
    try {
      if (item.parentId == null) {
        await dispatch(completeBoardCard(item.id));
      } else {
        await dispatch(
          updateBoardCardSubtask(item.parentId, item.id, { isCompleted: !isClosedFromList }),
        );
      }
      await dispatch(fetchTasks());
    } finally {
      onPendingChange(null);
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
      className={cn(
        'shrink-0',
        isClosed ? 'text-success' : 'text-muted hover:text-foreground',
      )}
      onPointerDown={(e) => e.stopPropagation()}
      onPress={() => void handleToggleComplete()}
    >
      {isClosed ? <CircleCheckFill /> : <CircleCheck aria-hidden />}
    </ButtonIcon>
  );
}
