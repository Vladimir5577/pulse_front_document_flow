import type { DragEndEvent, DragMoveEvent } from '@dnd-kit/react';

export function orderedIdsShallowEqual(
  a: Record<string, string[]>,
  b: Record<string, string[]>,
): boolean {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  for (const key of aKeys) {
    const aIds = a[key] ?? [];
    const bIds = b[key] ?? [];
    if (aIds.length !== bIds.length) {
      return false;
    }
    for (let i = 0; i < aIds.length; i++) {
      if (aIds[i] !== bIds[i]) {
        return false;
      }
    }
  }
  return true;
}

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
