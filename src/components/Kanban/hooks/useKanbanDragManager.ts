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
import { flushSync } from 'react-dom';
import { findHorizontalScrollContainer, getClientPoint } from '../utils/dnd';
import {
  flipTasks,
  getPlaceholderInsertPosition,
  readOrderedIdsFromDOM,
} from '../utils/dom';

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
      // Дефолт dnd-kit — Delay 200 + Distance 5 и preventActivation на button/a/input.
      // Мышь: Distance 0 (как вкладки досок) — первый пиксель, клик без сдвига живой.
      // preventActivation почти выключен: карточку можно схватить с чипа/кнопки.
      // Блок подзадач — исключение: там свой UI (инпут, чекбоксы), drag карточки мешает.
      sensors: [
        PointerSensor.configure({
          preventActivation: (event) =>
            event.target instanceof Element &&
            Boolean(event.target.closest('[data-kanban-card-subtasks]')),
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

    let placeholder: HTMLElement | null = null;
    let sourceElement: HTMLElement | null = null;
    let activeTaskList: HTMLElement | null = null;
    let lastPointer: { x: number; y: number } | null = null;
    let hScroller: HTMLElement | null = null;
    let hScrollerRect: DOMRect | null = null;
    let edgeScrollRafId = 0;
    let scrollFollowPending = false;

    const onAnyScroll = () => {
      // dnd-kit не шлёт dragmove при прокрутке (указатель не двигается) —
      // догоняем placeholder сами по последним координатам указателя.
      if (scrollFollowPending) return;
      scrollFollowPending = true;
      requestAnimationFrame(() => {
        scrollFollowPending = false;
        if (lastPointer) {
          repositionPlaceholder(lastPointer.x, lastPointer.y);
        }
      });
    };

    // Автоскролл доски по горизонтали: dnd-kit скроллит только ближайший
    // scroll-контейнер (вертикальный список колонки) и не доходит до доски.
    const edgeScrollTick = () => {
      if (hScroller && hScrollerRect && lastPointer) {
        const zone = 48;
        let dx = 0;
        if (lastPointer.x > hScrollerRect.right - zone) {
          dx = Math.min(16, (lastPointer.x - (hScrollerRect.right - zone)) / 3);
        } else if (lastPointer.x < hScrollerRect.left + zone) {
          dx = -Math.min(16, (hScrollerRect.left + zone - lastPointer.x) / 3);
        }
        if (dx !== 0) {
          hScroller.scrollLeft += dx;
        }
      }
      edgeScrollRafId = requestAnimationFrame(edgeScrollTick);
    };

    const stopDragFollowers = () => {
      document.removeEventListener('scroll', onAnyScroll, { capture: true });
      if (edgeScrollRafId) {
        cancelAnimationFrame(edgeScrollRafId);
        edgeScrollRafId = 0;
      }
      lastPointer = null;
      hScroller = null;
      hScrollerRect = null;
    };

    const removePlaceholder = (animate = false) => {
      const lists = [activeTaskList];
      const exclude = sourceElement;
      const collapse = () => {
        placeholder?.remove();
        placeholder = null;
        sourceElement = null;
        activeTaskList = null;
        stopDragFollowers();
      };
      if (animate) {
        flipTasks(lists, exclude, collapse);
        return;
      }
      collapse();
    };

    /** Колонка под указателем — по горизонтальному попаданию x в её прямоугольник. */
    const findColumnListByX = (x: number): HTMLElement | null => {
      for (const element of Object.values(columnRefs.current)) {
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right) {
          return element.querySelector<HTMLElement>('[data-task-list]');
        }
      }
      return null;
    };

    const repositionPlaceholder = (
      x: number,
      y: number,
      taskListOverride?: HTMLElement | null,
      animate = true,
    ) => {
      if (!placeholder || !sourceElement) {
        return;
      }
      const taskList = taskListOverride ?? findColumnListByX(x);
      if (!taskList) {
        return;
      }
      const fromList = activeTaskList;
      activeTaskList = taskList;

      const { insertBefore, shouldMove } = getPlaceholderInsertPosition({
        taskList,
        sourceElement,
        placeholder,
        y,
      });
      if (!shouldMove) {
        return;
      }
      const slot = placeholder;
      const move = () => {
        if (insertBefore) {
          taskList.insertBefore(slot, insertBefore);
        } else {
          taskList.appendChild(slot);
        }
      };
      if (animate) {
        flipTasks([fromList, taskList], sourceElement, move);
        return;
      }
      move();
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
      // Карточка уже уехала в position:fixed — слот сразу на её высоту,
      // иначе соседи сначала схлопнутся и потом отскочат вверх.
      const alreadyLifted = getComputedStyle(element).position === 'fixed';
      placeholder.style.height = alreadyLifted ? '0px' : `${rect.height}px`;
      element.parentElement.insertBefore(placeholder, element.nextSibling);
      if (alreadyLifted) {
        void placeholder.offsetHeight;
        placeholder.style.height = `${rect.height}px`;
      }

      hScroller = findHorizontalScrollContainer(element);
      hScrollerRect = hScroller?.getBoundingClientRect() ?? null;
      document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
      edgeScrollRafId = requestAnimationFrame(edgeScrollTick);
    };

    const handleDragMove = (event: DragMoveEvent) => {
      if (!placeholder || !sourceElement) {
        return;
      }

      const point = getClientPoint(event);
      if (point) {
        lastPointer = point;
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
      }
      if (!taskList || !point) {
        return;
      }

      repositionPlaceholder(point.x, point.y, taskList);
    };

    const handleDragEnd = (event: DragEndEvent) => {
      const sourceId = event.operation.source?.id;
      const currentPlaceholder = placeholder;
      const currentSource = sourceElement;

      // Отпускание вне колонок (target пуст) — отмена, как вёл себя heroui-канбан.
      const targetId = event.operation.target?.id;
      const hasValidTarget = typeof targetId === 'string' && targetId.startsWith('column-');

      if (
        event.canceled ||
        !hasValidTarget ||
        typeof sourceId !== 'string' ||
        !currentPlaceholder ||
        !currentSource
      ) {
        removePlaceholder(true);
        return;
      }

      // Сенсор dnd-kit планирует dragmove через rAF: последний сдвиг указателя
      // перед отпусканием может не успеть. Дочитываем финальные координаты
      // из dragend и ставим placeholder в актуальный слот.
      const endPoint = getClientPoint(event);
      if (endPoint) {
        repositionPlaceholder(endPoint.x, endPoint.y, undefined, false);
      }

      const next = readOrderedIdsFromDOM({
        columnIds: columnIdsRef.current,
        taskRefs: taskRefs.current,
        columnRefs: columnRefs.current,
        sourceId,
        sourceElement: currentSource,
        placeholder: currentPlaceholder,
      });

      if (next) {
        flushSync(() => {
          onCardsReorderRef.current(next, sourceId);
        });
      }
      removePlaceholder();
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
