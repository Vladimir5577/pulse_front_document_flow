'use client';

import { useIsMobile } from '@heroui/use-is-mobile';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

const DRAG_THRESHOLD_PX = 4;

/** Элементы, с которых не стартуем pan — клики, DnD карточек/колонок, формы. */
const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'textarea',
  'select',
  'label',
  'option',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[contenteditable="true"]',
  '[data-slot="kanban-card"]',
  '[data-slot="kanban-drag-handle"]',
  '[data-kanban-card-menu]',
  '[data-kanban-column-drag-handle]',
  '[draggable="true"]',
].join(',');

type DragState = {
  active: boolean;
  moved: boolean;
  pointerId: number | null;
  startX: number;
  startScrollLeft: number;
};

type HorizontalDragToScrollResult = {
  isDragging: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
};

/**
 * Горизонтальный drag-to-scroll (ЛКМ): зажал и потащил — скроллится контейнер.
 * Не активируется с интерактивных элементов и карточек (чтобы не мешать DnD).
 * На mobile (`useIsMobile`) полностью отключён.
 *
 * `containerRef` создаётся снаружи и вешается на scroll-контейнер (`ref={...}`).
 */
export function useHorizontalDragToScroll(
  containerRef: RefObject<HTMLElement | null>,
): HorizontalDragToScrollResult {
  const isMobile = useIsMobile();
  const [isDragging, setIsDragging] = useState(false);
  const stateRef = useRef<DragState>({
    active: false,
    moved: false,
    pointerId: null,
    startX: 0,
    startScrollLeft: 0,
  });

  const endDrag = useCallback(
    (pointerId: number) => {
      const state = stateRef.current;
      if (!state.active || state.pointerId !== pointerId) {
        return;
      }

      if (state.moved) {
        setIsDragging(false);
        try {
          containerRef.current?.releasePointerCapture(pointerId);
        } catch {
          // ignore: capture could already be released
        }
      }

      stateRef.current = {
        active: false,
        moved: false,
        pointerId: null,
        startX: 0,
        startScrollLeft: 0,
      };
    },
    [containerRef],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (isMobile) {
        return;
      }

      if (event.button !== 0 || event.pointerType !== 'mouse') {
        return;
      }

      const el = containerRef.current;
      if (!el) {
        return;
      }

      // Нечего скроллить
      if (el.scrollWidth <= el.clientWidth) {
        return;
      }

      const target = event.target;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      stateRef.current = {
        active: true,
        moved: false,
        pointerId: event.pointerId,
        startX: event.clientX,
        startScrollLeft: el.scrollLeft,
      };
    },
    [containerRef, isMobile],
  );

  useEffect(() => {
    if (isMobile) {
      return;
    }

    const onPointerMove = (event: PointerEvent) => {
      const state = stateRef.current;
      if (!state.active || state.pointerId !== event.pointerId) {
        return;
      }

      const el = containerRef.current;
      if (!el) {
        return;
      }

      const dx = event.clientX - state.startX;

      if (!state.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) {
          return;
        }

        state.moved = true;
        setIsDragging(true);
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // ignore
        }
      }

      el.scrollLeft = state.startScrollLeft - dx;
      event.preventDefault();
    };

    const onPointerUp = (event: PointerEvent) => {
      endDrag(event.pointerId);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [containerRef, endDrag, isMobile]);

  return {
    isDragging: isMobile ? false : isDragging,
    onPointerDown,
  };
}
