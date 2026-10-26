import { toast } from '@/components/Toast';

export const MAX_CARD_ASSIGNEES = 8;

/** true — состав уже больше лимита, добавление не делать. */
export function overAssigneeLimit(nextCount: number): boolean {
  if (nextCount <= MAX_CARD_ASSIGNEES) return false;
  toast.error('Не больше 8 исполнителей');
  return true;
}
