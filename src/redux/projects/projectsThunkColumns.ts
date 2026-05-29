import { apiFetch } from '@/lib/api';
import type { BoardColumn } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { boardColumnPatched, boardColumnRemoved } from './projectsSlice';

export interface PatchBoardColumnPayload {
  position?: number;
  headerColor?: string;
  title?: string;
  projectId: number;
  boardId: number;
}

interface UpdateBoardColumnResponse {
  id: number;
  title: string;
  headerColor: string;
  position: number;
}

/**
 * Синхронизирует порядок колонки с сервером.
 * `PATCH /spa/api/projects/{projectId}/boards/{boardId}/columns/{columnId}`.
 */
export const patchBoardColumn = (columnId: number, payload: PatchBoardColumnPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardColumn | null> => {
    const body: Record<string, unknown> = {};
    if (payload.position !== undefined) body.position = payload.position;
    if (payload.headerColor !== undefined) body.headerColor = payload.headerColor;
    if (payload.title !== undefined) body.title = payload.title;
    if (Object.keys(body).length === 0) return null;

    const accessToken = getState().auth.accessToken;

    const updated = await apiFetch<UpdateBoardColumnResponse>(
      `/spa/api/projects/${payload.projectId}/boards/${payload.boardId}/columns/${columnId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );

    const board = getState().projects.boardView.data;
    const existing = board?.columns.find((col) => col.id === columnId);
    if (!existing) {
      return null;
    }

    const column: BoardColumn = {
      ...existing,
      title: updated.title,
      headerColor: updated.headerColor,
      position: updated.position,
    };

    dispatch(
      boardColumnPatched({
        column: {
          id: columnId,
          title: updated.title,
          headerColor: updated.headerColor,
          position: updated.position,
        },
      }),
    );

    return column;
  };

export const deleteBoardColumn = (projectId: number, boardId: number, columnId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`/spa/api/projects/${projectId}/boards/${boardId}/columns/${columnId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(boardColumnRemoved(columnId));
  };
