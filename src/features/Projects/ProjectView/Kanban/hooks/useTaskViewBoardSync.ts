import { useEffect } from 'react';
import { useStore } from 'react-redux';
import { findBoardCard, flattenBoardCards } from '@/features/Projects/utils/boardCards';
import { useAppDispatch } from '@/redux/hooks';
import {
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
  boardLabelsReplaced,
} from '@/redux/projects/slices';
import {
  TASK_VIEW_CHANGED,
  toggleLabels,
  type TaskViewChangedDetail,
} from '@/redux/taskView/events';
import type { RootState } from '@/redux/store';

export function useTaskViewBoardSync() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();

  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<TaskViewChangedDetail>).detail;
      const board = store.getState().projects.boardView.data;

      switch (detail.kind) {
        case 'card':
          dispatch(boardCardPatched({ card: detail.card }));
          return;
        case 'cardAdded':
          dispatch(boardItemAdded(detail.card));
          return;
        case 'cardRemoved':
          dispatch(boardItemRemoved(detail.cardId));
          return;
        case 'labelCreated':
          if (!board || board.id !== detail.boardId || !board.labels) return;
          dispatch(boardLabelsReplaced([...board.labels, detail.label]));
          return;
        case 'labelDeleted': {
          if (!board || board.id !== detail.boardId) return;
          if (board.labels) {
            dispatch(boardLabelsReplaced(board.labels.filter((label) => label.id !== detail.labelId)));
          }
          for (const item of flattenBoardCards(board.cardsByColumnId)) {
            if (!item.labels.some((label) => label.id === detail.labelId)) continue;
            dispatch(
              boardCardPatched({
                card: {
                  id: item.id,
                  labels: item.labels.filter((label) => label.id !== detail.labelId),
                },
              }),
            );
          }
          return;
        }
        case 'labelToggled': {
          if (!board || board.id !== detail.boardId) return;
          const found = findBoardCard(board, detail.cardId);
          if (!found) return;
          dispatch(
            boardCardPatched({
              card: {
                id: detail.cardId,
                labels: toggleLabels(found.card.labels, detail.label, detail.action),
              },
            }),
          );
        }
      }
    };

    window.addEventListener(TASK_VIEW_CHANGED, onChanged);
    return () => window.removeEventListener(TASK_VIEW_CHANGED, onChanged);
  }, [dispatch, store]);
}
