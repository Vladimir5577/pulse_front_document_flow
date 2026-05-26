import { apiFetch } from '@/lib/api';
import type { BoardCardLabel } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { boardCardPatched } from './projectsSlice';

function boardLabelsPath(projectId: number, boardId: number): string {
  return `/spa/api/projects/${projectId}/boards/${boardId}/labels`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Список меток доски — `GET /spa/api/projects/{id}/boards/{boardId}/labels`. */
export const fetchBoardLabels = (projectId: number, boardId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardLabel[]> => {
    const accessToken = getState().auth.accessToken;

    return apiFetch<BoardCardLabel[]>(boardLabelsPath(projectId, boardId), {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
  };

export interface CreateBoardLabelPayload {
  name: string;
  /** Значение enum с бэкенда, например `bg-primary`. */
  color?: string;
}

/** Создаёт метку на доске — `POST .../labels`. */
export const createBoardLabel = (
  projectId: number,
  boardId: number,
  payload: CreateBoardLabelPayload,
) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardLabel | null> => {
    const name = payload.name.trim();
    if (!name) return null;

    const accessToken = getState().auth.accessToken;

    const body: Record<string, string> = { name };
    if (payload.color) {
      body.color = payload.color;
    }

    return apiFetch<BoardCardLabel>(boardLabelsPath(projectId, boardId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  };

/** Удаляет метку с доски — `DELETE .../labels/{labelId}`. */
export const deleteBoardLabel = (projectId: number, boardId: number, labelId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${boardLabelsPath(projectId, boardId)}/${labelId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
  };

export type ToggleCardLabelAction = 'attached' | 'detached';

interface ToggleCardLabelResponse {
  action: ToggleCardLabelAction;
  labelId: number;
}

/**
 * Переключает метку на карточке — `POST .../labels/cards/{cardId}/{labelId}`.
 * Обновляет `labels` в `boardView` и `cardView`.
 */
export const toggleCardLabel = (
  projectId: number,
  boardId: number,
  cardId: number,
  label: BoardCardLabel,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ToggleCardLabelResponse> => {
    const accessToken = getState().auth.accessToken;

    const result = await apiFetch<ToggleCardLabelResponse>(
      `${boardLabelsPath(projectId, boardId)}/cards/${cardId}/${label.id}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(accessToken),
      },
    );

    const state = getState().projects;
    const boardItem = state.boardView.data?.items.find((item) => item.id === cardId);
    const currentLabels =
      state.cardView.data?.id === cardId ? state.cardView.data.labels : (boardItem?.labels ?? []);

    const labels =
      result.action === 'attached'
        ? currentLabels.some((item) => item.id === label.id)
          ? currentLabels
          : [...currentLabels, label]
        : currentLabels.filter((item) => item.id !== label.id);

    dispatch(boardCardPatched({ card: { id: cardId, labels } }));

    return result;
  };
