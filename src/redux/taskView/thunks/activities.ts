import { apiFetch } from '@/lib/api';
import {
  cardActivitiesFetchError,
  cardActivitiesFetched,
  cardActivitiesLoading,
} from '@/redux/taskView/slices';
import type { ProjectHistoryListResponse } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';

function cardHistoryPath(cardId: number, cursor: number): string {
  const params = new URLSearchParams({ limit: '50' });
  if (cursor > 0) params.set('cursor', String(cursor));
  return `/spa/api/kanban/cards/${cardId}/history?${params}`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Загружает историю задачи — `GET /spa/api/kanban/cards/{cardId}/history`. */
export const fetchBoardCardActivities = (cardId: number, options?: { append?: boolean }) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectHistoryListResponse> => {
    const append = options?.append ?? false;
    const { card } = getState().taskView;

    if (card.cardId !== cardId) {
      throw new Error('Карточка была закрыта или переключена');
    }

    const cursor = append ? card.activities.nextCursor : 0;

    dispatch(cardActivitiesLoading({ append }));

    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<ProjectHistoryListResponse>(cardHistoryPath(cardId, cursor), {
        credentials: 'include',
        headers: authHeaders(accessToken),
      });

      if (getState().taskView.card.cardId !== cardId) {
        return data;
      }

      dispatch(
        cardActivitiesFetched({
          items: data.items ?? [],
          hasMore: data.hasMore,
          nextCursor: data.nextCursor ?? 0,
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
