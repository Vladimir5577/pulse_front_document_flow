/** Тип sortable/draggable для колонки доски. */
export const KANBAN_DND_COLUMN_TYPE = 'kanban-dnd-column';

/** Тип sortable/draggable для карточки. */
export const KANBAN_DND_CARD_TYPE = 'kanban-dnd-card';

/** Группа sortable для горизонтального reorder колонок. */
export const KANBAN_DND_COLUMN_GROUP = 'kanban-dnd-board-columns';

const COLUMN_SORTABLE_PREFIX = 'kanban-dnd-sortable-column-';
const CARD_SORTABLE_PREFIX = 'kanban-dnd-sortable-card-';

/** Уникальный id sortable для колонки (не совпадает с id карточки при том же числе). */
export function columnSortableId(columnId: number): string {
  return `${COLUMN_SORTABLE_PREFIX}${columnId}`;
}

/** Уникальный id sortable для карточки. */
export function cardSortableId(cardId: number): string {
  return `${CARD_SORTABLE_PREFIX}${cardId}`;
}

export function parseColumnSortableId(id: unknown): number | null {
  if (typeof id !== 'string' || !id.startsWith(COLUMN_SORTABLE_PREFIX)) return null;
  const parsed = Number(id.slice(COLUMN_SORTABLE_PREFIX.length));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function parseCardSortableId(id: unknown): number | null {
  if (typeof id !== 'string' || !id.startsWith(CARD_SORTABLE_PREFIX)) return null;
  const parsed = Number(id.slice(CARD_SORTABLE_PREFIX.length));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function cardGroupForColumn(columnId: number): string {
  return `kanban-dnd-cards-col-${columnId}`;
}

export function parseColumnIdFromCardGroup(group: unknown): number | null {
  if (typeof group !== 'string') return null;
  const prefix = 'kanban-dnd-cards-col-';
  if (!group.startsWith(prefix)) return null;
  const id = Number(group.slice(prefix.length));
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function emptyColumnDropId(columnId: number): string {
  return `kanban-dnd-empty-col-${columnId}`;
}

export function parseColumnIdFromEmptyDropId(id: unknown): number | null {
  if (typeof id !== 'string') return null;
  const prefix = 'kanban-dnd-empty-col-';
  if (!id.startsWith(prefix)) return null;
  const colId = Number(id.slice(prefix.length));
  return Number.isFinite(colId) && colId > 0 ? colId : null;
}
