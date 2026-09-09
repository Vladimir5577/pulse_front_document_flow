import { applyPositions } from '@/features/Projects/utils/fractionalPosition';
import { apiFetch } from '@/lib/api';
import type { BoardColumn } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import { boardColumnAdded, boardColumnPatched, boardColumnRemoved, boardColumnsReplaced } from '../slices';

interface CreateBoardColumnResponse {
  id: number;
  title: string;
  headerColor: string;
  position: number;
}

/** Создаёт колонку — `POST /spa/api/kanban/projects/{projectId}/boards/{boardId}/columns`. */
export const createBoardColumn = (projectId: number, boardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardColumn | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const created = await apiFetch<CreateBoardColumnResponse>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}/columns`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: trimmed }),
      },
    );

    const column: BoardColumn = {
      id: created.id,
      title: created.title,
      headerColor: created.headerColor,
      position: created.position,
    };

    dispatch(boardColumnAdded(column));
    return column;
  };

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
  rebalancedColumns: { id: number; position: number }[] | null;
}

/**
 * Синхронизирует порядок колонки с сервером.
 * `PATCH /spa/api/kanban/projects/{projectId}/boards/{boardId}/columns/{columnId}`.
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
      `/spa/api/kanban/projects/${payload.projectId}/boards/${payload.boardId}/columns/${columnId}`,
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

    const rebalanced = updated.rebalancedColumns;
    // Ребаланс переписал position всех колонок. Ставим числа на место — иначе
    // sortByPosition утащит колонку среди ещё старых соседей.
    if (rebalanced?.length && board) {
      dispatch(boardColumnsReplaced(applyPositions(board.columns, rebalanced)));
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
          ...(!rebalanced?.length && { position: updated.position }),
        },
      }),
    );

    return column;
  };

export const deleteBoardColumn = (projectId: number, boardId: number, columnId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`/spa/api/kanban/projects/${projectId}/boards/${boardId}/columns/${columnId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(boardColumnRemoved(columnId));
  };
