import {
  Feedback,
  PointerActivationConstraints,
  DragDropManager,
} from '@dnd-kit/dom';
import {
  KeyboardSensor,
  PointerSensor,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/react';
import { useEffect, useRef, type MutableRefObject } from 'react';
import { getClientY } from '../utils/dnd';
import { getPlaceholderInsertPosition, readOrderedIdsFromDOM } from '../utils/dom';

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

/**
 * DnD-менеджер на @dnd-kit/dom с feedback:'move' — без плейсхолдера dnd-kit
 * и его MutationObserver-ов. Сам перетаскиваемый элемент во время drag в DOM
 * НЕ перемещается (двигается только под курсором через position:fixed), место
 * вставки показывает наш собственный placeholder. Так React остаётся
 * единственным владельцем порядка карточек, а cleanup dnd-kit не может
 * откатить DOM после коммита React (гонка, ломавшая reorder внутри колонки).
 */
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
            ? Feedback.configure({ feedback: 'move', dropAnimation: null })
            : plugin,
        ),
      // Дефолт dnd-kit — Delay 200 + Distance 5. Для мыши Distance 4:
      // drag стартует почти сразу, но микродвижение при клике не съедает клик.
      sensors: [
        PointerSensor.configure({
          activationConstraints: (event) => {
            if (event.pointerType === 'touch') {
              return [
                new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 }),
              ];
            }
            return [new PointerActivationConstraints.Distance({ value: 4 })];
          },
        }),
        KeyboardSensor,
      ],
    });

    let placeholder: HTMLElement | null = null;
    let sourceElement: HTMLElement | null = null;
    let activeTaskList: HTMLElement | null = null;

    const removePlaceholder = () => {
      placeholder?.remove();
      placeholder = null;
      sourceElement = null;
      activeTaskList = null;
    };

    const handleDragStart = (event: DragStartEvent) => {
      const sourceId = event.operation.source?.id;
      if (typeof sourceId !== 'string') {
        return;
      }
      const element = taskRefs.current[sourceId] ?? null;
      if (!element?.parentElement) {
        return;
      }
      sourceElement = element;
      activeTaskList = element.closest<HTMLElement>('[data-task-list]');

      const rect = element.getBoundingClientRect();
      placeholder = document.createElement('div');
      placeholder.setAttribute('data-kanban-placeholder', '');
      placeholder.style.height = `${rect.height}px`;
      element.parentElement.insertBefore(placeholder, element.nextSibling);
    };

    const handleDragMove = (event: DragMoveEvent) => {
      if (!placeholder || !sourceElement) {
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

      const { insertBefore, shouldMove } = getPlaceholderInsertPosition({
        taskList,
        sourceElement,
        placeholder,
        y,
      });
      if (!shouldMove) {
        return;
      }

      if (insertBefore) {
        taskList.insertBefore(placeholder, insertBefore);
      } else {
        taskList.appendChild(placeholder);
      }
    };

    const handleDragEnd = (event: DragEndEvent) => {
      const sourceId = event.operation.source?.id;
      const currentPlaceholder = placeholder;
      const currentSource = sourceElement;

      if (
        event.canceled ||
        typeof sourceId !== 'string' ||
        !currentPlaceholder ||
        !currentSource
      ) {
        removePlaceholder();
        return;
      }

      const next = readOrderedIdsFromDOM({
        columnIds: columnIdsRef.current,
        taskRefs: taskRefs.current,
        columnRefs: columnRefs.current,
        sourceId,
        sourceElement: currentSource,
        placeholder: currentPlaceholder,
      });

      removePlaceholder();

      if (next) {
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
      removePlaceholder();
      manager.destroy();
      managerRef.current = null;
    };
  }, [columnRefs, isDisabled, managerRef, taskRefs]);
}
