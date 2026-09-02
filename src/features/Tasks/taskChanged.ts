export const TASK_CHANGED_EVENT = 'tasks:changed';

export type TaskChangedDetail = {
  cardId: number;
  title: string;
  priority: string | null;
  dueDate: string | null;
  columnId: number;
  columnTitle: string;
  completedAt: string | null;
};

export function emitTaskChanged(detail: TaskChangedDetail) {
  window.dispatchEvent(new CustomEvent(TASK_CHANGED_EVENT, { detail }));
}
