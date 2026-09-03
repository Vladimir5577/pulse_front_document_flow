import { apiFetch } from '@/lib/api';
import { cardPatched } from '@/redux/taskView/slices';
import { emitTaskViewChanged, toggleLabels } from '@/redux/taskView/events';
import type { BoardCardLabel } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';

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
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardLabel | null> => {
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

    emitTaskViewChanged({ kind: 'labelCreated', boardId, label: created });
    return created;
  };

/**
 * Удаляет метку с доски — `DELETE .../labels/{labelId}`.
 */
export const deleteBoardLabel = (projectId: number, boardId: number, labelId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${boardLabelsPath(projectId, boardId)}/${labelId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    emitTaskViewChanged({ kind: 'labelDeleted', boardId, labelId });

    const openCard = getState().taskView.card.data;
    if (openCard?.labels.some((label) => label.id === labelId)) {
      dispatch(
        cardPatched({
          id: openCard.id,
          labels: openCard.labels.filter((label) => label.id !== labelId),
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

    emitTaskViewChanged({
      kind: 'labelToggled',
      boardId,
      cardId,
      label,
      action: result.action,
    });

    const openCard = getState().taskView.card.data;
    if (openCard?.id === cardId) {
      dispatch(cardPatched({ id: cardId, labels: toggleLabels(openCard.labels, label, result.action) }));
    }

    return result;
  };
