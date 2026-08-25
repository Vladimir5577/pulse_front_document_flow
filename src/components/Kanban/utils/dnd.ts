import type { DragEndEvent, DragMoveEvent } from '@dnd-kit/react';

export function getClientPoint(
  event: DragMoveEvent | DragEndEvent,
): { x: number; y: number } | undefined {
  const position = event.operation.position as
    | { current?: { x: number; y: number } }
    | undefined;
  const current = position?.current;
  if (typeof current?.x === 'number' && typeof current?.y === 'number') {
    return { x: current.x, y: current.y };
  }
  const native = (event as { nativeEvent?: Event }).nativeEvent;
  if (native && 'clientY' in native && typeof (native as PointerEvent).clientY === 'number') {
    return { x: (native as PointerEvent).clientX, y: (native as PointerEvent).clientY };
  }
  return undefined;
}

/** Ближайший предок с горизонтальной прокруткой (для автоскролла доски). */
export function findHorizontalScrollContainer(start: HTMLElement): HTMLElement | null {
  let el: HTMLElement | null = start.parentElement;
  while (el && el !== document.body) {
    const cs = getComputedStyle(el);
    if (
      (cs.overflowX === 'auto' || cs.overflowX === 'scroll') &&
      el.scrollWidth > el.clientWidth + 1
    ) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}
