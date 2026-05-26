'use client';

import { useMemo } from 'react';
import type { Key } from 'react-aria-components';
import { isTextDropItem, useDragAndDrop } from 'react-aria-components/useDragAndDrop';
import type {
  UseKanbanReturn,
  UseKanbanColumnOptions,
  UseKanbanColumnReturn,
} from '@heroui-pro/react';
import { useAppDispatch } from '@/redux/hooks';
import { boardItemsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardCard } from '@/redux/projects/projectsThunkCards';
import type { KanbanItem } from '@/types/features/projects';
import { computePosition } from '../utils/fractionalPosition';
import { reorderByKey } from '../utils/reorderByKey';

const getKanbanItemKey = (item: KanbanItem) => String(item.id);

function toItemKey(key: Key): string {
  return String(key);
}

export function useProjectKanbanColumn(
  kanban: UseKanbanReturn<KanbanItem>,
  column: string,
  options?: UseKanbanColumnOptions,
): UseKanbanColumnReturn<KanbanItem> {
  const dispatch = useAppDispatch();
  const { dragType, getColumn, list } = kanban;
  const columnId = Number(column);

  const items = useMemo(
    () => list.items.filter((item) => getColumn(item) === column),
    [list.items, getColumn, column],
  );

  /** Применяет drop карточки рядом с targetKey: локально, в Redux и на сервере. */
  const commitDropAtTarget = (movedKey: string, targetKey: string, before: boolean) => {
    if (!list.getItem(movedKey)) return;

    const reordered = reorderByKey(
      list.items,
      getKanbanItemKey,
      movedKey,
      targetKey,
      before,
      { status: column },
    );
    const columnItems = reordered.filter((it) => it.status === column);
    const movedIdx = columnItems.findIndex((it) => String(it.id) === movedKey);
    const newPosition = computePosition(
      movedIdx > 0 ? columnItems[movedIdx - 1].position : undefined,
      movedIdx < columnItems.length - 1 ? columnItems[movedIdx + 1].position : undefined,
    );

    if (before) {
      list.moveBefore(targetKey, [movedKey]);
    } else {
      list.moveAfter(targetKey, [movedKey]);
    }
    list.update(movedKey, (prev) => ({ ...prev, status: column, position: newPosition }));

    const finalItems = reordered.map((it) =>
      String(it.id) === movedKey ? { ...it, position: newPosition } : it,
    );
    dispatch(boardItemsReplaced(finalItems));

    if (Number.isFinite(columnId)) {
      dispatch(
        patchBoardCard(Number(movedKey), {
          position: newPosition,
          columnId,
        }),
      );
    }
  };

  /** Drop в пустую колонку: ставим в конец колонки. */
  const commitDropToEmpty = (movedKey: string) => {
    const moved = list.getItem(movedKey);
    if (!moved) return;

    const columnItems = list.items.filter((it) => getColumn(it) === column);
    const maxPos = columnItems.reduce((max, it) => Math.max(max, it.position), 0);
    const newPosition = maxPos + 1;

    list.update(movedKey, (prev) => ({ ...prev, status: column, position: newPosition }));

    const finalItems = list.items.map((it) =>
      String(it.id) === movedKey
        ? { ...it, status: column, position: newPosition }
        : it,
    );
    dispatch(boardItemsReplaced(finalItems));

    if (Number.isFinite(columnId)) {
      dispatch(
        patchBoardCard(Number(movedKey), {
          position: newPosition,
          columnId,
        }),
      );
    }
  };

  const { dragAndDropHooks } = useDragAndDrop({
    acceptedDragTypes: [dragType],
    getDropOperation: () => 'move',
    getItems: (keys) => {
      const key = toItemKey([...keys][0]);
      return [{ [dragType]: key, 'text/plain': key }];
    },
    async onInsert(e) {
      const movedKey = (
        await Promise.all(
          e.items.filter(isTextDropItem).map((item) => item.getText(dragType)),
        )
      )[0];
      if (!movedKey) return;

      commitDropAtTarget(
        movedKey,
        toItemKey(e.target.key),
        e.target.dropPosition === 'before',
      );
    },
    onReorder(e) {
      const movedKey = toItemKey([...e.keys][0]);
      const targetKey = toItemKey(e.target.key);
      if (movedKey === targetKey) return;

      commitDropAtTarget(movedKey, targetKey, e.target.dropPosition === 'before');
    },
    async onRootDrop(e) {
      const movedKey = (
        await Promise.all(
          e.items.filter(isTextDropItem).map((item) => item.getText(dragType)),
        )
      )[0];
      if (!movedKey) return;

      commitDropToEmpty(movedKey);
    },
    renderDropIndicator: options?.renderDropIndicator,
  });

  return {
    // @ts-expect-error react-aria duplicate package types
    dragAndDropHooks,
    items,
  };
}
