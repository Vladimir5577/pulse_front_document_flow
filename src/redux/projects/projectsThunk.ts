import { apiFetch } from '@/lib/api';
import { userProjectAdded, userProjectRemoved, userProjectUpdated } from '@/redux/auth/authSlice';
import type {
  CreatedProject,
  BoardCardDetail,
  KanbanItem,
  ProjectBoard,
  ProjectBoardDetail,
  ProjectDetail,
  RawProjectBoardDetail,
  UpdatedProject,
} from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';
import type { AppDispatch, RootState } from '../store';
import {
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  openCardView,
  cardViewFetched,
  cardViewFetchError,
  resetCardView,
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
  projectBoardAdded,
  projectBoardRemoved,
  projectBoardRenamed,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
} from './projectsSlice';

/** Преобразует ответ API во внутренний нормализованный формат с плоским items. */
function normalizeBoardDetail(raw: RawProjectBoardDetail): ProjectBoardDetail {
  const sortedColumns = [...raw.columns].sort((a, b) => a.position - b.position);

  const columns = sortedColumns.map(({ cards: _cards, ...meta }) => meta);
  const items: KanbanItem[] = sortedColumns.flatMap((col) =>
    [...col.cards]
      .sort((a, b) => a.position - b.position)
      .map((card) => ({ ...card, status: String(col.id) })),
  );

  return {
    id: raw.id,
    title: raw.title,
    updatedAt: raw.updatedAt,
    columns,
    items,
  };
}

export const createProject = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<CreatedProject | null> => {
    const accessToken = getState().auth.accessToken;

    const project = await apiFetch<CreatedProject>('/spa/api/projects', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name }),
    });

    const navItem: KanbanProjectNavItem = {
      id: project.id,
      name: project.name,
      description: project.description,
      isOwner: project.isOwner,
      isProjectAdmin: project.isProjectAdmin,
      entryBoardId: project.entryBoardId,
      entryHref: `/projects/${project.id}`,
    };
    dispatch(userProjectAdded(navItem));

    return project;
  };

interface DeleteProjectResponse {
  success: boolean;
}

export const deleteProject = (projectId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<boolean> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch<DeleteProjectResponse>(`/spa/api/projects/${projectId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(userProjectRemoved(projectId));

    return true;
  };

export interface UpdateProjectPayload {
  name?: string;
  description?: string | null;
}

export const updateProject = (projectId: number, payload: UpdateProjectPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<UpdatedProject | null> => {
    const accessToken = getState().auth.accessToken;

    const body: Record<string, unknown> = {};
    if (payload.name !== undefined) {
      body.name = payload.name;
    }
    if (payload.description !== undefined) {
      body.description = payload.description;
    }

    const updated = await apiFetch<UpdatedProject>(`/spa/api/projects/${projectId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    dispatch(
      projectViewPatched({
        name: updated.name,
        description: updated.description,
        updatedAt: updated.updatedAt,
      }),
    );
    dispatch(
      userProjectUpdated({
        id: updated.id,
        name: updated.name,
        description: updated.description,
      }),
    );

    return updated;
  };

export const fetchProjectById = (id: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(projectViewFetch());

      const accessToken = getState().auth.accessToken;

      const data = await apiFetch<ProjectDetail>(`/spa/api/projects/${id}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(projectViewFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(projectViewFetchError({ message }));
      throw e;
    }
  };

export const createProjectBoard = (projectId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(`/spa/api/projects/${projectId}/boards`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title }),
    });

    dispatch(projectBoardAdded(board));
    return board;
  };

export const renameProjectBoard = (projectId: number, boardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ProjectBoard | null> => {
    const accessToken = getState().auth.accessToken;

    const board = await apiFetch<ProjectBoard>(
      `/spa/api/projects/${projectId}/boards/${boardId}`,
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
      `/spa/api/projects/${projectId}/boards/${boardId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    dispatch(projectBoardRemoved(boardId));
    return data;
  };

export const fetchProjectBoard = (projectId: number, boardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(boardViewFetch());

      const accessToken = getState().auth.accessToken;

      const raw = await apiFetch<RawProjectBoardDetail>(
        `/spa/api/projects/${projectId}/boards/${boardId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      const data = normalizeBoardDetail(raw);
      dispatch(boardViewFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(boardViewFetchError({ message }));
      throw e;
    }
  };

export interface PatchBoardCardPayload {
  position: number;
  columnId: number;
  prevUpdatedAt?: string | null;
}

/**
 * Отправляет на сервер move карточки. Порядок и position в Redux уже выставлены
 * клиентом (optimistic) — здесь только синхронизируем updatedAt и подтверждённый position.
 */
export const patchBoardCard = (cardId: number, payload: PatchBoardCardPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
    const accessToken = getState().auth.accessToken;

    const body: Record<string, unknown> = {
      position: payload.position,
      column_id: payload.columnId,
    };
    if (payload.prevUpdatedAt) {
      body.prev_updated_at = payload.prevUpdatedAt;
    }

    const moveResult = await apiFetch<{
      id: number;
      columnId: number;
      position: number;
      updatedAt: string | null;
    }>(`/spa/api/cards/${cardId}/move`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const board = getState().projects.boardView.data;
    const existing = board?.items.find((it) => it.id === cardId);
    if (!existing) {
      return null;
    }

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          position: moveResult.position,
          updatedAt: moveResult.updatedAt,
        },
      }),
    );

    return {
      ...existing,
      position: moveResult.position,
      updatedAt: moveResult.updatedAt,
    };
  };

interface CreateBoardCardResponse {
  id: number;
  title: string;
  position: number;
  columnId: number;
}

/** Создаёт карточку в колонке через `POST /spa/api/cards` и добавляет её в Redux. */
export const createBoardCard = (columnId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const created = await apiFetch<CreateBoardCardResponse>('/spa/api/cards', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ column_id: columnId, title: trimmed }),
    });

    const item: KanbanItem = {
      id: created.id,
      title: created.title,
      description: null,
      position: created.position,
      priority: null,
      dueDate: null,
      labels: [],
      assignees: [],
      checklistTotal: 0,
      checklistDone: 0,
      commentsCount: 0,
      updatedAt: null,
      status: String(created.columnId),
    };

    dispatch(boardItemAdded(item));
    return item;
  };

interface UpdateBoardCardResponse {
  id: number;
  title: string;
  updatedAt: string | null;
}

/** Обновляет заголовок карточки через `PATCH /spa/api/cards/{id}`. */
export const updateBoardCardTitle = (cardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<UpdateBoardCardResponse | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const updated = await apiFetch<UpdateBoardCardResponse>(`/spa/api/cards/${cardId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: trimmed }),
    });

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          title: updated.title,
          updatedAt: updated.updatedAt,
        },
      }),
    );

    return updated;
  };

/** Открывает сайдбар карточки и загружает детали `GET /spa/api/cards/{id}`. */
export const openBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardDetail> => {
    dispatch(openCardView(cardId));

    try {
      const accessToken = getState().auth.accessToken;

      const data = await apiFetch<BoardCardDetail>(`/spa/api/cards/${cardId}`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      dispatch(cardViewFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(cardViewFetchError({ message }));
      throw e;
    }
  };

export const closeBoardCardView = () => (dispatch: AppDispatch) => {
  dispatch(resetCardView());
};

export interface UpdateBoardCardPayload {
  title?: string;
  description?: string | null;
  priority?: string | null;
  dueDate?: string | null;
  borderColor?: string | null;
}

interface UpdateBoardCardFullResponse {
  id: number;
  title?: string;
  description?: string | null;
  priority?: string | null;
  priorityLabel?: string | null;
  priorityColor?: string | null;
  dueDate?: string | null;
  borderColor?: string | null;
  updatedAt: string | null;
}

/** Обновляет несколько полей карточки одним `PATCH /spa/api/cards/{id}`. */
export const updateBoardCard = (cardId: number, patch: UpdateBoardCardPayload) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const body: Record<string, unknown> = {};
    if (patch.title !== undefined) body.title = patch.title;
    if (patch.description !== undefined) body.description = patch.description;
    if (patch.priority !== undefined) body.priority = patch.priority;
    if (patch.dueDate !== undefined) body.dueDate = patch.dueDate;
    if (patch.borderColor !== undefined) body.borderColor = patch.borderColor;

    if (Object.keys(body).length === 0) return;

    const accessToken = getState().auth.accessToken;

    const updated = await apiFetch<UpdateBoardCardFullResponse>(`/spa/api/cards/${cardId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...(updated.title !== undefined && { title: updated.title }),
          ...(updated.description !== undefined && { description: updated.description }),
          ...(updated.priority !== undefined && { priority: updated.priority }),
          ...(updated.priorityLabel !== undefined && { priorityLabel: updated.priorityLabel }),
          ...(updated.priorityColor !== undefined && { priorityColor: updated.priorityColor }),
          ...(updated.dueDate !== undefined && { dueDate: updated.dueDate }),
          ...(updated.borderColor !== undefined && { borderColor: updated.borderColor }),
          updatedAt: updated.updatedAt,
        },
      }),
    );
  };

/** Удаляет карточку через `DELETE /spa/api/cards/{id}`. */
export const deleteBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`/spa/api/cards/${cardId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    dispatch(boardItemRemoved(cardId));
  };
