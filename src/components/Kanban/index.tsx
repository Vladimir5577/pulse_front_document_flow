'use client';

import {
  DragDropManager,
  Draggable,
  Droppable,
} from '@dnd-kit/dom';
import { useEffect, useMemo, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setTasks } from '@/redux/kanban/kanbanSlice';
import KanbanAddColumnActions from './KanbanAddColumnActions';
import KanbanColumn from './KanbanColumn';
import { useKanbanDragManager } from './hooks/useKanbanDragManager';
import './index.css';

export default function Kanban() {
  const dispatch = useAppDispatch();
  const columns = useAppSelector((state) => state.kanban.columns);
  const tasks = useAppSelector((state) => state.kanban.tasks);

  const managerRef = useRef<DragDropManager | null>(null);
  const taskRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const columnRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const tasksByColumn = useMemo(
    () => columns.map((column) => tasks.filter((task) => task.columnId === column.id)),
    [columns, tasks],
  );

  useKanbanDragManager({
    managerRef,
    taskRefs,
    columnRefs,
    tasks,
    columns,
    onTasksReorder: (newOrder) => {
      dispatch(setTasks(newOrder));
    },
  });

  useEffect(() => {
    const manager = managerRef.current;
    if (!manager) {
      return;
    }

    const draggables: Draggable[] = [];
    const columnDroppables: Droppable[] = [];

    tasksByColumn.forEach((columnTasks, columnIndex) => {
      const columnId = columns[columnIndex]?.id;
      if (typeof columnId !== 'number') {
        return;
      }

      const columnElement = columnRefs.current[columnId];
      if (columnElement) {
        columnDroppables.push(
          new Droppable({
            id: `column-${columnId}`,
            element: columnElement,
            type: 'column',
            accept: 'task',
          }, manager)
        );
      }

      columnTasks.forEach((task) => {
        const taskElement = taskRefs.current[task.id];
        if (!taskElement) {
          return;
        }

        draggables.push(
          new Draggable(
            {
              id: task.id,
              element: taskElement,
              type: 'task',
            },
            manager,
          ),
        );
      });
    });

    return () => {
      draggables.forEach((d) => d.destroy());
      columnDroppables.forEach((d) => d.destroy());
    };
  }, [columns, tasksByColumn]);

  return (
    <div id="kanban-container" className="h-screen w-full overflow-auto">
      <div className="flex min-h-full min-w-full md:min-w-max">
        {columns.map((column, index) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasksByColumn[index] ?? []}
            onTaskRef={(taskId, element) => {
              taskRefs.current[taskId] = element;
            }}
            onColumnRef={(columnId, element) => {
              columnRefs.current[columnId] = element;
            }}
          />
        ))}
        <div className="flex h-full w-full shrink-0 items-start justify-center p-3 md:w-[300px]">
          <KanbanAddColumnActions />
        </div>
      </div>
    </div>
  );
}
