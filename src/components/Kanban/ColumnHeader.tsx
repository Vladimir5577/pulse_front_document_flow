'use client';

import { addTask } from '@/redux/kanban/kanbanSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { KanbanColumnItem } from '@/types/global';

type ColumnHeaderProps = {
  column: KanbanColumnItem;
};

export default function ColumnHeader({ column }: ColumnHeaderProps) {
  const dispatch = useAppDispatch();
  const allTasks = useAppSelector((state) => state.kanban.tasks);
  const columnTasksCount = allTasks.filter((task) => task.columnId === column.id).length;
  const nextTaskId = allTasks.length + 1;

  return (
    <div className={'sticky top-0 z-10 bg-background p-1 ' + column.color}>
      <div className="font-medium">{column.title}</div>
      <button
        type="button"
        onClick={() =>
          dispatch(
            addTask({
              id: `task-${nextTaskId}`,
              title: `Задача ${columnTasksCount + 1}`,
              columnId: column.id,
            }),
          )
        }
        className="text-left text-sm underline"
      >
        + Добавить задачу
      </button>
    </div>
  );
}
