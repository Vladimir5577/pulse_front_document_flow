import { DragDropManager, type DragEndEvent, type DragMoveEvent, type DragStartEvent, Feedback } from '@dnd-kit/dom';
import { useEffect, useRef, type MutableRefObject } from 'react';
import type { KanbanTaskItem } from '@/types/global';
import { getClientY, tasksShallowEqual } from '../utils/dnd';
import { getInsertPosition, readOrderFromDOM } from '../utils/dom';

type TaskRefs = Record<string, HTMLDivElement | null>;
type ColumnRefs = Record<number, HTMLDivElement | null>;
type ColumnItem = { id: number };

type UseKanbanDragManagerParams = {
  managerRef: MutableRefObject<DragDropManager | null>;
  taskRefs: MutableRefObject<TaskRefs>;
  columnRefs: MutableRefObject<ColumnRefs>;
  tasks: KanbanTaskItem[];
  columns: ColumnItem[];
  onTasksReorder: (tasks: KanbanTaskItem[]) => void;
};

export function useKanbanDragManager(params: UseKanbanDragManagerParams): void {
  const { managerRef, taskRefs, columnRefs, tasks, columns, onTasksReorder } = params;

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks; // eslint-disable-line
  const columnsRef = useRef(columns);
  columnsRef.current = columns; // eslint-disable-line

  useEffect(() => {
    const manager = new DragDropManager({
      plugins: (defaults) => [...defaults, Feedback.configure({ feedback: 'clone', dropAnimation: null })],
    });

    let originAnchor: { parent: Node; before: Node | null; sourceId: string } | null = null;
    let lockedTaskList: { element: HTMLElement; originalHeight: string } | null = null;

    const lockSourceTaskListHeight = (sourceElement: HTMLElement) => {
      const taskList = sourceElement.closest<HTMLElement>('[data-task-list]');
      const kanbanContainer = document.getElementById('kanban-container');
      if (!taskList || !kanbanContainer) {
        return;
      }
      const renderedHeight = Math.round(kanbanContainer.getBoundingClientRect().height);
      if (renderedHeight >= kanbanContainer.scrollHeight) {
        return;
      }
      lockedTaskList = {
        element: taskList,
        originalHeight: taskList.style.height,
      };
      taskList.style.height = `${taskList.getBoundingClientRect().height}px`;
    };

    const unlockSourceTaskListHeight = () => {
      if (!lockedTaskList) {
        return;
      }
      lockedTaskList.element.style.height = lockedTaskList.originalHeight;
      lockedTaskList = null;
    };

    const handleDragStart = (event: DragStartEvent) => {
      const sourceId = event.operation.source?.id;
      if (typeof sourceId !== 'string') {
        return;
      }
      const sourceElement = taskRefs.current[sourceId];
      if (!sourceElement?.parentNode) {
        return;
      }
      originAnchor = {
        parent: sourceElement.parentNode,
        before: sourceElement.nextSibling,
        sourceId,
      };
      lockSourceTaskListHeight(sourceElement);
    };

    const restoreSourceToOrigin = () => {
      if (!originAnchor) {
        return;
      }
      const element = taskRefs.current[originAnchor.sourceId];
      if (!element) {
        return;
      }
      try {
        originAnchor.parent.insertBefore(element, originAnchor.before);
      } catch {}
    };

    const handleDragMove = (event: DragMoveEvent) => {
      const sourceId = event.operation.source?.id;
      if (typeof sourceId !== 'string') {
        return;
      }
      const sourceElement = taskRefs.current[sourceId];
      if (!sourceElement) {
        return;
      }

      const targetId = event.operation.target?.id;
      if (typeof targetId !== 'string' || !targetId.startsWith('column-')) {
        return;
      }
      const columnId = Number(targetId.replace('column-', ''));
      if (!Number.isFinite(columnId)) {
        return;
      }

      const columnElement = columnRefs.current[columnId];
      const taskList = columnElement?.querySelector<HTMLElement>('[data-task-list]');
      if (!taskList) {
        return;
      }

      const y = getClientY(event);
      if (typeof y !== 'number') {
        return;
      }

      const { insertBefore, shouldMove } = getInsertPosition({
        taskList,
        sourceElement,
        y,
      });
      if (!shouldMove) {
        return;
      }

      if (insertBefore) {
        taskList.insertBefore(sourceElement, insertBefore);
      } else {
        taskList.appendChild(sourceElement);
      }
    };

    const handleDragEnd = (event: DragEndEvent) => {
      if (event.canceled) {
        restoreSourceToOrigin();
        unlockSourceTaskListHeight();
        originAnchor = null;
        return;
      }
      const newOrder = readOrderFromDOM({
        tasks: tasksRef.current,
        columns: columnsRef.current,
        taskRefs: taskRefs.current,
        columnRefs: columnRefs.current,
      });
      restoreSourceToOrigin();
      unlockSourceTaskListHeight();
      originAnchor = null;
      if (
        newOrder.length === tasksRef.current.length &&
        !tasksShallowEqual(newOrder, tasksRef.current)
      ) {
        onTasksReorder(newOrder);
      }
    };

    manager.monitor.addEventListener('dragstart', handleDragStart);
    manager.monitor.addEventListener('dragmove', handleDragMove);
    manager.monitor.addEventListener('dragend', handleDragEnd);
    managerRef.current = manager;

    return () => {
      manager.monitor.removeEventListener('dragstart', handleDragStart);
      manager.monitor.removeEventListener('dragmove', handleDragMove);
      manager.monitor.removeEventListener('dragend', handleDragEnd);
      unlockSourceTaskListHeight();
      manager.destroy();
      managerRef.current = null;
    };
  }, [columnRefs, managerRef, onTasksReorder, taskRefs]);
}
