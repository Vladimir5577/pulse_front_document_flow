import { apiFetch } from '@/lib/api';
import type { BoardCardDetail, BoardCardStandalone } from '@/types/features/projects';
import {
  cardViewFetchError,
  cardViewFetched,
  openCardView,
  resetCardView,
} from '@/redux/projects/slices';
import { resetBoardView as resetBoardViewAction } from '@/redux/projects/slices/boardView';
import { resetProjectView as resetProjectViewAction } from '@/redux/projects/slices/view';
import type { AppDispatch, RootState } from '../store';
import { resetTasks, tasksOpened } from './tasksSlice';

/** Открывает панель задачи: `GET /spa/api/kanban/cards/{id}/standalone`. Не трогает project/board view. */
export const openTask = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardDetail> => {
    dispatch(resetProjectViewAction());
    dispatch(resetBoardViewAction());
    dispatch(openCardView(cardId));

    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<BoardCardStandalone>(`/spa/api/kanban/cards/${cardId}/standalone`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const card = data.card;
      dispatch(cardViewFetched(card));
      dispatch(
        tasksOpened({
          projectId: data.projectId,
          memberRole: data.memberRole,
          members: data.members ?? [],
          columns: data.columns ?? [],
          labels: data.labels ?? [],
          doneColumnId: data.doneColumnId,
        }),
      );
      return card;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(cardViewFetchError({ message }));
      dispatch(resetTasks());
      throw e;
    }
  };

export const closeTask = () => (dispatch: AppDispatch) => {
  dispatch(resetTasks());
  dispatch(resetCardView());
};
