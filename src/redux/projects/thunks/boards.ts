import { apiFetch } from '@/lib/api';
import type {
  ProjectBoard,
  ProjectBoardDetail,
  RawProjectBoardDetail,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import {
  boardDoneColumnIdSet,
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  projectBoardAdded,
  projectBoardPatched,
  projectBoardRemoved,
  projectBoardRenamed,
} from '../slices';

/** Преобразует ответ API во внутренний формат с карточками по колонкам. */
function normalizeBoardDetail(raw: RawProjectBoardDetail): ProjectBoardDetail {
  const sortedColumns = [...raw.columns].sort((a, b) => a.position - b.position);

  const columns = sortedColumns.map(({ cards: _cards, ...meta }) => meta);
  const cardsByColumnId: ProjectBoardDetail['cardsByColumnId'] = {};
  for (const col of sortedColumns) {
    cardsByColumnId[String(col.id)] = [...col.cards]
      .sort((a, b) => a.position - b.position)
      .map((card) => ({ ...card, status: String(col.id) }));
  }

  return {
    id: raw.id,
    title: raw.title,
    updatedAt: raw.updatedAt,
    doneColumnId: raw.doneColumnId ?? null,
    columns,
    cardsByColumnId,
  };
}

export interface CreateBoardColumnInput {
  title: string;
  headerColor: string;
}

export const createProjectBoard = (
  projectId: number,
  title: string,
  columns?: CreateBoardColumnInput[],
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(`/spa/api/kanban/projects/${projectId}/boards`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title,
        ...(columns !== undefined && columns.length > 0 && { columns }),
      }),
      isCustomErrorHandler: true,
    });

    dispatch(
      projectBoardAdded({
        ...board,
        doneColumnId: board.doneColumnId ?? null,
      }),
    );
    return board;
  };

export const renameProjectBoard = (projectId: number, boardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title }),
      },
    );

    dispatch(projectBoardRenamed(board));
    return board;
  };

export const patchProjectBoardDoneColumn = (
  projectId: number,
  boardId: number,
  doneColumnId: number | null,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ doneColumnId: doneColumnId ?? 0 }),
      },
    );

    dispatch(
      projectBoardPatched({
        board: {
          id: board.id,
          doneColumnId: board.doneColumnId ?? null,
          updatedAt: board.updatedAt,
        },
      }),
    );
    if (getState().projects.boardView.data?.id === boardId) {
      dispatch(boardDoneColumnIdSet(board.doneColumnId ?? null));
    }
    return board;
  };

export const patchProjectBoardArchived = (
  projectId: number,
  boardId: number,
  archived: boolean,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ archived }),
      },
    );

    dispatch(
      projectBoardPatched({
        board: {
          id: board.id,
          archivedAt: board.archivedAt ?? null,
          updatedAt: board.updatedAt,
        },
      }),
    );
    return board;
  };

export const patchProjectBoardPosition = (
  projectId: number,
  boardId: number,
  position: number,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ position }),
      },
    );

    dispatch(
      projectBoardPatched({
        board: {
          id: board.id,
          position: board.position,
          updatedAt: board.updatedAt,
        },
      }),
    );
    return board;
  };

interface DeleteProjectBoardResponse {
  success: boolean;
  nextBoardId: number | null;
}

export const deleteProjectBoard = (projectId: number, boardId: number) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<DeleteProjectBoardResponse | null> => {
    const accessToken = getState().auth.accessToken;

    const data = await apiFetch<DeleteProjectBoardResponse>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    dispatch(projectBoardRemoved(boardId));
    return data;
  };

export const fetchProjectBoardDetail = (projectId: number, boardId: number) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoardDetail> => {
    const accessToken = getState().auth.accessToken;

    const raw = await apiFetch<RawProjectBoardDetail>(
      `/spa/api/kanban/projects/${projectId}/boards/${boardId}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    return normalizeBoardDetail(raw);
  };

export const fetchProjectBoard = (projectId: number, boardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const isStale = () => getState().projects.view.currentBoardId !== boardId;

    try {
      dispatch(boardViewFetch());
      const data = await dispatch(fetchProjectBoardDetail(projectId, boardId));
      if (isStale()) {
        return data;
      }
      dispatch(boardViewFetched(data));
      return data;
    } catch (e: unknown) {
      if (isStale()) {
        throw e;
      }
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(boardViewFetchError({ message }));
      throw e;
    }
  };
