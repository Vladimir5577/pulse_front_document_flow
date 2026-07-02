import { useLayoutEffect, useRef } from 'react';
import type { ListData } from 'react-aria-components/useListData';
import type { KanbanItem } from '@/types/features/projects';

const getItemKey = (item: KanbanItem) => String(item.id);


function assigneesKey(assignees: KanbanItem['assignees']): string {
  return assignees.map((a) => `${a.id}:${a.name}`).join(',');
}

function labelsKey(labels: KanbanItem['labels']): string {
  return labels.map((l) => `${l.id}:${l.color}:${l.name}`).join(',');
}

function itemNeedsUpdate(current: KanbanItem, next: KanbanItem): boolean {
  return (
    current.status !== next.status ||
    current.position !== next.position ||
    current.title !== next.title ||
    current.borderColor !== next.borderColor ||
    current.priority !== next.priority ||
    current.dueDate !== next.dueDate ||
    current.completedAt !== next.completedAt ||
    current.commentsCount !== next.commentsCount ||
    current.checklistDone !== next.checklistDone ||
    current.checklistTotal !== next.checklistTotal ||
    assigneesKey(current.assignees) !== assigneesKey(next.assignees) ||
    labelsKey(current.labels) !== labelsKey(next.labels)
  );
}

function orderKeys(items: KanbanItem[]): string {
  return items.map(getItemKey).join(',');
}

/** Приводит list useKanban к массиву items из Redux. */
function applyItemsToList(
  list: ListData<KanbanItem>,
  nextItems: KanbanItem[],
): void {
  const nextByKey = new Map(nextItems.map((item) => [getItemKey(item), item]));

  for (const item of [...list.items]) {
    const key = getItemKey(item);
    if (!nextByKey.has(key)) {
      list.remove(key);
    }
  }

  for (const item of nextItems) {
    const key = getItemKey(item);
    const existing = list.getItem(key);
    if (!existing) {
      list.append(item);
    } else if (itemNeedsUpdate(existing, item)) {
      list.update(key, item);
    }
  }

  if (orderKeys(list.items) === orderKeys(nextItems)) {
    return;
  }

  for (let index = nextItems.length - 1; index >= 0; index -= 1) {
    const key = getItemKey(nextItems[index]);
    const currentIndex = list.items.findIndex((i) => getItemKey(i) === key);
    if (currentIndex !== index) {
      list.move(key, index);
    }
  }
}

/**
 * Синхронизирует kanban.list с items из Redux.
 * Запускается только при изменении сигнатуры; list и items держим в ref,
 * чтобы новые ссылки между рендерами не вызывали лишних запусков.
 */
export function useSyncKanbanFromRedux(
  list: ListData<KanbanItem>,
  items: KanbanItem[],
  signature: string,
): void {
  const listRef = useRef(list);
  listRef.current = list; // eslint-disable-line

  const itemsRef = useRef(items);
  itemsRef.current = items; // eslint-disable-line

  const lastSignatureRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (lastSignatureRef.current === signature) {
      return;
    }
    lastSignatureRef.current = signature;
    applyItemsToList(listRef.current, itemsRef.current);
  }, [signature]);
}
