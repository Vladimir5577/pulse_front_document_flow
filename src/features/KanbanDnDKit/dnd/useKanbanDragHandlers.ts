'use client';

import { useCallback } from 'react';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/dom/sortable';
import { useAppDispatch } from '@/redux/hooks';
import { boardColumnsReplaced, boardItemsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import { patchBoardCard } from '@/redux/projects/projectsThunkCards';
import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import { commitColumnReorder } from '@/features/Projects/ProjectItem/Kanban/utils/commitColumnReorder';
import { sortByPosition } from '@/features/Projects/ProjectItem/Kanban/utils/fractionalPosition';
import { commitCardMove } from '../domain/commitCardMove';
import {
  KANBAN_DND_CARD_TYPE,
  KANBAN_DND_COLUMN_TYPE,
  parseCardSortableId,
  parseColumnIdFromCardGroup,
  parseColumnIdFromEmptyDropId,
  parseColumnSortableId,
} from './constants';

export function useKanbanDragHandlers({
  boardId,
  columns,
  items,
  projectId,
  setActiveKind,
}: {
  boardId: number;
  columns: BoardColumn[];
  items: KanbanItem[];
  projectId: number;
  setActiveKind: (kind: 'column' | 'card' | null) => void;
}) {
  const dispatch = useAppDispatch();
  const sortedColumns = sortByPosition(columns);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const { source } = event.operation;
      if (!isSortable(source)) {
        setActiveKind(null);
        return;
      }
      if (source.type === KANBAN_DND_COLUMN_TYPE) {
        setActiveKind('column');
      } else if (source.type === KANBAN_DND_CARD_TYPE) {
        setActiveKind('card');
      } else {
        setActiveKind(null);
      }
    },
    [setActiveKind],
  );

  const handleColumnDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { source } = event.operation;
      if (!isSortable(source) || source.type !== KANBAN_DND_COLUMN_TYPE) return;
      if (source.index === source.initialIndex) return;

      const movedId = parseColumnSortableId(source.id);
      if (movedId == null || !sortedColumns.some((c) => c.id === movedId)) return;

      const result = commitColumnReorder(sortedColumns, movedId, source.index);
      if (!result) return;

      const previousColumns = sortedColumns;
      dispatch(boardColumnsReplaced(result.columns));
      void dispatch(
        patchBoardColumn(movedId, {
          position: result.newPosition,
          projectId,
          boardId,
        }),
      ).catch(() => {
        dispatch(boardColumnsReplaced(previousColumns));
      });
    },
    [boardId, dispatch, projectId, sortedColumns],
  );

  const handleCardDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { source, target } = event.operation;
      if (!isSortable(source) || source.type !== KANBAN_DND_CARD_TYPE) return;

      const movedId = parseCardSortableId(source.id);
      if (movedId == null || !items.some((i) => i.id === movedId)) return;

      if (target && isSortable(target) && target.type === KANBAN_DND_COLUMN_TYPE) {
        return;
      }

      let toColumnId: string | null = null;
      let newIndex = source.index;

      const emptyColId = target ? parseColumnIdFromEmptyDropId(target.id) : null;
      if (emptyColId != null) {
        toColumnId = String(emptyColId);
        const withoutMoved = items.filter((i) => i.id !== movedId);
        newIndex = withoutMoved.filter((i) => i.status === toColumnId).length;
      } else {
        const colFromSource = parseColumnIdFromCardGroup(source.group);
        if (colFromSource == null) return;
        toColumnId = String(colFromSource);
        newIndex = source.index;
        const initialCol = parseColumnIdFromCardGroup(source.initialGroup);
        if (
          initialCol != null &&
          initialCol === colFromSource &&
          source.index === source.initialIndex
        ) {
          return;
        }
      }

      if (toColumnId == null) return;

      const result = commitCardMove(items, movedId, toColumnId, newIndex);
      if (!result) return;

      const previousItems = items;
      dispatch(boardItemsReplaced(result.items));
      void dispatch(
        patchBoardCard(movedId, {
          position: result.newPosition,
          columnId: result.columnId,
        }),
      ).catch(() => {
        dispatch(boardItemsReplaced(previousItems));
      });
    },
    [dispatch, items],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveKind(null);
      if (event.canceled) return;

      const { source } = event.operation;
      if (!isSortable(source)) return;

      if (source.type === KANBAN_DND_COLUMN_TYPE) {
        handleColumnDragEnd(event);
        return;
      }
      if (source.type === KANBAN_DND_CARD_TYPE) {
        handleCardDragEnd(event);
      }
    },
    [handleCardDragEnd, handleColumnDragEnd, setActiveKind],
  );

  return { handleDragStart, handleDragEnd };
}
