import type { DragEndEvent, DragMoveEvent } from '@dnd-kit/react';

export function getClientY(event: DragMoveEvent | DragEndEvent): number | undefined {
  const position = event.operation.position as
    | { current?: { x: number; y: number } }
    | undefined;
  const y = position?.current?.y;
  if (typeof y === 'number') {
    return y;
  }
  const native = (event as { nativeEvent?: Event }).nativeEvent;
  if (native && 'clientY' in native && typeof (native as PointerEvent).clientY === 'number') {
    return (native as PointerEvent).clientY;
  }
  return undefined;
}
