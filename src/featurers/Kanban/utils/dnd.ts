import type { DragEndEvent, DragMoveEvent } from '@dnd-kit/dom';
import type { KanbanTaskItem } from '@/types/global';

export function tasksShallowEqual(a: KanbanTaskItem[], b: KanbanTaskItem[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].columnId !== b[i].columnId) {
      return false;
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
