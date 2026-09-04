import { cardPatched } from '@/redux/taskView/slices/card';
import type { BoardCardLabel, KanbanItem } from '@/types/features/projects';
import type { TaskViewCardPatch } from '@/types/features/taskView';
import type { AppDispatch } from '../store';

export const TASK_VIEW_CHANGED = 'task-view-changed';

export type { TaskViewCardPatch };

export type TaskViewChangedDetail =
  | { kind: 'card'; card: TaskViewCardPatch }
  | { kind: 'cardAdded'; card: KanbanItem }
  | { kind: 'cardRemoved'; cardId: number }
  | { kind: 'labelCreated'; boardId: number; label: BoardCardLabel }
  | { kind: 'labelDeleted'; boardId: number; labelId: number }
  | {
      kind: 'labelToggled';
      boardId: number;
      cardId: number;
      label: BoardCardLabel;
      action: 'attached' | 'detached';
    };

export function emitTaskViewChanged(detail: TaskViewChangedDetail): void {
  window.dispatchEvent(new CustomEvent(TASK_VIEW_CHANGED, { detail }));
}

/** Свой слот + событие для доски и /my. */
export function notifyCardChanged(dispatch: AppDispatch, card: TaskViewCardPatch): void {
  dispatch(cardPatched(card));
  emitTaskViewChanged({ kind: 'card', card });
}

export function toggleLabels(
  labels: BoardCardLabel[],
  label: BoardCardLabel,
  action: 'attached' | 'detached',
): BoardCardLabel[] {
  return action === 'attached'
    ? labels.some((item) => item.id === label.id)
      ? labels
      : [...labels, label]
    : labels.filter((item) => item.id !== label.id);
}
