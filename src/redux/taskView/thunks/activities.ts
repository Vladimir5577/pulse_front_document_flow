import { apiFetch } from '@/lib/api';
import {
  cardActivitiesFetchError,
  cardActivitiesFetched,
  cardActivitiesLoading,
} from '@/redux/taskView/slices';
import type { BoardCardActivitiesResponse } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';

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
    const { card } = getState().taskView;

    if (card.cardId !== cardId) {
      throw new Error('Карточка была закрыта или переключена');
    }

    const offset = append ? card.activities.nextOffset : 0;

    dispatch(cardActivitiesLoading({ append }));

    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<BoardCardActivitiesResponse>(cardActivitiesPath(cardId, offset), {
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      if (getState().taskView.card.cardId !== cardId) {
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
      // Карточку уже сменили — ошибка старого запроса к новой не относится (FE-59).
      if (getState().taskView.card.cardId !== cardId) {
        throw e;
      }
      const message = e instanceof Error ? e.message : 'Не удалось загрузить историю';
      dispatch(cardActivitiesFetchError({ message }));
      throw e;
    }
  };
