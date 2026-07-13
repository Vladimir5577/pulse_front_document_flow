import { apiFetch } from '@/lib/api';
import type { BoardCardActivitiesResponse } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import {
  cardActivitiesFetchError,
  cardActivitiesFetched,
  cardActivitiesLoading,
} from './projectsSlice';

function cardActivitiesPath(cardId: number, offset: number): string {
  const params = offset > 0 ? `?offset=${offset}` : '';
  return `/spa/api/kanban/cards/${cardId}/activities${params}`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Загружает историю задачи — `GET /spa/api/kanban/cards/{cardId}/activities`. */
export const fetchBoardCardActivities = (cardId: number, options?: { append?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardActivitiesResponse> => {
    const append = options?.append ?? false;
    const { cardView } = getState().projects;

    if (cardView.cardId !== cardId) {
      throw new Error('Карточка была закрыта или переключена');
    }

    const offset = append ? cardView.activities.nextOffset : 0;

    dispatch(cardActivitiesLoading({ append }));

    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<BoardCardActivitiesResponse>(cardActivitiesPath(cardId, offset), {
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      if (getState().projects.cardView.cardId !== cardId) {
        return data;
      }

      dispatch(
        cardActivitiesFetched({
          items: data.items,
          hasMore: data.hasMore,
          nextOffset: data.nextOffset,
          append,
        }),
      );

      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Не удалось загрузить историю';
      dispatch(cardActivitiesFetchError({ message }));
      throw e;
    }
  };
