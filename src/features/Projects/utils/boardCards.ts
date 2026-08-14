import type { KanbanItem, ProjectBoardDetail } from '@/types/features/projects';

export function emptyCardsByColumnId(columnIds: Array<string | number>): Record<string, KanbanItem[]> {
  const result: Record<string, KanbanItem[]> = {};
  for (const id of columnIds) {
    result[String(id)] = [];
  }
  return result;
}

export function findBoardCard(
  board: ProjectBoardDetail,
  cardId: number,
): { columnKey: string; index: number; card: KanbanItem } | null {
  for (const [columnKey, cards] of Object.entries(board.cardsByColumnId)) {
    const index = cards.findIndex((card) => card.id === cardId);
    if (index !== -1) {
      return { columnKey, index, card: cards[index] };
    }
  }
  return null;
}

/** Вставляет карточку в массив колонки по position. */
export function insertCardByPosition(cards: KanbanItem[], card: KanbanItem): void {
  const firstGreaterIndex = cards.findIndex((it) => it.position > card.position);
  if (firstGreaterIndex !== -1) {
    cards.splice(firstGreaterIndex, 0, card);
    return;
  }
  cards.push(card);
}

export function flattenBoardCards(cardsByColumnId: Record<string, KanbanItem[]>): KanbanItem[] {
  return Object.values(cardsByColumnId).flat();
}

export function filterCardsByColumnId(
  cardsByColumnId: Record<string, KanbanItem[]>,
  onlyMyTasks: boolean,
  currentUserId: number | null,
): Record<string, KanbanItem[]> {
  if (!onlyMyTasks || currentUserId == null) {
    return cardsByColumnId;
  }

  const result: Record<string, KanbanItem[]> = {};
  for (const [columnId, cards] of Object.entries(cardsByColumnId)) {
    result[columnId] = cards.filter((card) =>
      card.assignees.some((assignee) => assignee.id === currentUserId),
    );
  }
  return result;
}

/** Переиспользует предыдущий объект карточки, если поля не изменились — критично для memo. */
export function reuseBoardCard(
  prev: KanbanItem | undefined,
  item: KanbanItem,
  columnKey: string,
): KanbanItem {
  const subtasks = item.subtasks ?? prev?.subtasks;
  if (
    prev &&
    prev.status === columnKey &&
    prev.position === item.position &&
    prev.title === item.title &&
    prev.description === item.description &&
    prev.priority === item.priority &&
    prev.dueDate === item.dueDate &&
    prev.borderColor === item.borderColor &&
    prev.completedAt === item.completedAt &&
    prev.commentsCount === item.commentsCount &&
    prev.checklistDone === item.checklistDone &&
    prev.checklistTotal === item.checklistTotal &&
    prev.updatedAt === item.updatedAt &&
    prev.assignees === item.assignees &&
    prev.labels === item.labels &&
    prev.subtasks === subtasks
  ) {
    return prev;
  }

  if (item.status === columnKey && item.subtasks === subtasks) {
    return item;
  }

  return subtasks !== undefined ? { ...item, status: columnKey, subtasks } : { ...item, status: columnKey };
}

export function computePosition(prev: number | undefined, next: number | undefined): number {
  if (prev !== undefined && next !== undefined) {
    return (prev + next) / 2;
  }
  if (prev !== undefined) {
    return prev + 1;
  }
  if (next !== undefined) {
    return next / 2;
  }
  return 1;
}
