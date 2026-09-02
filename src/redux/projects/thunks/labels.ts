import { apiFetch } from '@/lib/api';
import type { BoardCardLabel } from '@/types/features/projects';
import { flattenBoardCards } from '@/features/Projects/utils/boardCards';
import type { AppDispatch, RootState } from '../../store';
import { boardCardPatched, boardLabelsReplaced } from '../slices';

function boardLabelsPath(projectId: number, boardId: number): string {
  return `/spa/api/kanban/projects/${projectId}/boards/${boardId}/labels`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

/** Список меток доски — `GET /spa/api/kanban/projects/{id}/boards/{boardId}/labels`. */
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
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardLabel | null> => {
    const name = payload.name.trim();
    if (!name) return null;

    const accessToken = getState().auth.accessToken;

    const body: Record<string, string> = { name };
    if (payload.color) {
      body.color = payload.color;
    }

    const created = await apiFetch<BoardCardLabel>(boardLabelsPath(projectId, boardId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const labels = getState().projects.boardView.data?.labels;
    if (labels) {
      dispatch(boardLabelsReplaced([...labels, created]));
    }

    return created;
  };

/**
 * Удаляет метку с доски — `DELETE .../labels/{labelId}`.
 * Снимает метку со всех карточек в `boardView` / `cardView`.
 */
export const deleteBoardLabel = (projectId: number, boardId: number, labelId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${boardLabelsPath(projectId, boardId)}/${labelId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    const board = getState().projects.boardView.data;
    if (!board) return;

    if (board.labels) {
      dispatch(boardLabelsReplaced(board.labels.filter((label) => label.id !== labelId)));
    }

    for (const item of flattenBoardCards(board.cardsByColumnId)) {
      if (!item.labels.some((label) => label.id === labelId)) continue;

      dispatch(
        boardCardPatched({
          card: { id: item.id, labels: item.labels.filter((label) => label.id !== labelId) },
        }),
      );
    }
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
    const boardItem = state.boardView.data
      ? Object.values(state.boardView.data.cardsByColumnId)
        .flat()
        .find((item) => item.id === cardId)
      : undefined;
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
