'use client';

import { useCallback, useState } from 'react';
import { useAppDispatch } from '@/redux/hooks';
import { boardColumnsReplaced } from '@/redux/projects/projectsSlice';
import { patchBoardColumn } from '@/redux/projects/projectsThunkColumns';
import type { BoardColumn } from '@/types/features/projects';
import { commitColumnReorder } from '@/features/Projects/ProjectItem/Kanban/utils/commitColumnReorder';

export type ColumnMoveDirection = 'left' | 'right';

export function useColumnReorderByButtons(
  sortedColumns: BoardColumn[],
  projectId: number,
  boardId: number,
) {
  const dispatch = useAppDispatch();
  const [movingColumnId, setMovingColumnId] = useState<number | null>(null);

  const canMoveLeft = useCallback(
    (columnId: number) => {
      const index = sortedColumns.findIndex((c) => c.id === columnId);
      return index > 0;
    },
    [sortedColumns],
  );

  const canMoveRight = useCallback(
    (columnId: number) => {
      const index = sortedColumns.findIndex((c) => c.id === columnId);
      return index >= 0 && index < sortedColumns.length - 1;
    },
    [sortedColumns],
  );

  const moveColumn = useCallback(
    async (columnId: number, direction: ColumnMoveDirection) => {
      const index = sortedColumns.findIndex((c) => c.id === columnId);
      if (index === -1) return;

      const newIndex = direction === 'left' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= sortedColumns.length) return;

      const result = commitColumnReorder(sortedColumns, columnId, newIndex);
      if (!result) return;

      const previousColumns = sortedColumns;
      dispatch(boardColumnsReplaced(result.columns));
      setMovingColumnId(columnId);

      try {
        await dispatch(
          patchBoardColumn(columnId, {
            position: result.newPosition,
            projectId,
            boardId,
          }),
        );
      } catch {
        dispatch(boardColumnsReplaced(previousColumns));
      } finally {
        setMovingColumnId(null);
      }
    },
    [boardId, dispatch, projectId, sortedColumns],
  );

  return {
    canMoveLeft,
    canMoveRight,
    moveColumn,
    movingColumnId,
  };
}
