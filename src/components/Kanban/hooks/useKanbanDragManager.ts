import {
  Feedback,
  PointerActivationConstraints,
  DragDropManager,
  Draggable,
  Droppable,
} from '@dnd-kit/dom';
import {
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/react';
import { useEffect, useRef, type MutableRefObject } from 'react';
import { getClientY, orderedIdsShallowEqual } from '../utils/dnd';
import { getInsertPosition, readOrderedIdsFromDOM } from '../utils/dom';

type TaskRefs = Record<string, HTMLElement | null>;
type ColumnRefs = Record<string, HTMLElement | null>;

type UseKanbanDragManagerParams = {
  managerRef: MutableRefObject<DragDropManager | null>;
  taskRefs: MutableRefObject<TaskRefs>;
  columnRefs: MutableRefObject<ColumnRefs>;
  columnIds: string[];
  isDisabled?: boolean;
  onCardsReorder: (orderedIdsByColumn: Record<string, string[]>, movedCardId: string) => void;
};

export function useKanbanDragManager(params: UseKanbanDragManagerParams): void {
  const {
    managerRef,
    taskRefs,
    columnRefs,
    columnIds,
    isDisabled = false,
    onCardsReorder,
  } = params;

  const columnIdsRef = useRef(columnIds);
  const onCardsReorderRef = useRef(onCardsReorder);

  useEffect(() => {
    columnIdsRef.current = columnIds;
    onCardsReorderRef.current = onCardsReorder;
  });

  useEffect(() => {
    if (isDisabled) {
      managerRef.current = null;
      return;
    }

    const manager = new DragDropManager({
      plugins: (defaults) =>
        defaults.map((plugin) =>
          plugin === Feedback
            ? Feedback.configure({ feedback: 'clone', dropAnimation: null })
            : plugin,
        ),
      // Дефолт dnd-kit — Delay 200 + Distance 5. Для мыши: без Delay, Distance 0 =
      // старт с первого пикселя движения (клик без move не активирует drag).
      sensors: [
        PointerSensor.configure({
          activationConstraints: (event) => {
            if (event.pointerType === 'touch') {
              return [
                new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 }),
              ];
            }
            return [new PointerActivationConstraints.Distance({ value: 0 })];
          },
        }),
        KeyboardSensor,
      ],
    });

    let originAnchor: { parent: Node; before: Node | null; sourceId: string } | null = null;
    let activeTaskList: HTMLElement | null = null;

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
      // clone-feedback оставляет placeholder в списке — lock высоты не нужен
      // (и getBoundingClientRect/scrollHeight на всём борде из 200 карт лагает).
      activeTaskList = sourceElement.closest<HTMLElement>('[data-task-list]');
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
      } catch {
        /* ignore */
      }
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
      const columnId = targetId.slice('column-'.length);
      if (!columnId) {
        return;
      }

      const columnElement = columnRefs.current[columnId];
      let taskList = activeTaskList;
      if (!taskList || !columnElement?.contains(taskList)) {
        taskList = columnElement?.querySelector<HTMLElement>('[data-task-list]') ?? null;
        activeTaskList = taskList;
      }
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
      const sourceId = event.operation.source?.id;

      if (event.canceled) {
        restoreSourceToOrigin();
        originAnchor = null;
        activeTaskList = null;
        return;
      }

      const next = readOrderedIdsFromDOM({
        columnIds: columnIdsRef.current,
        taskRefs: taskRefs.current,
        columnRefs: columnRefs.current,
      });

      restoreSourceToOrigin();
      originAnchor = null;
      activeTaskList = null;

      const prev = readOrderedIdsFromDOM({
        columnIds: columnIdsRef.current,
        taskRefs: taskRefs.current,
        columnRefs: columnRefs.current,
      });

      if (
        typeof sourceId === 'string' &&
        !orderedIdsShallowEqual(next, prev)
      ) {
        onCardsReorderRef.current(next, sourceId);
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
      manager.destroy();
      managerRef.current = null;
    };
  }, [columnRefs, isDisabled, managerRef, taskRefs]);
}
