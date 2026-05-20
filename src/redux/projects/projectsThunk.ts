import { apiFetch } from '@/lib/api';
import { userProjectAdded, userProjectRemoved } from '@/redux/auth/authSlice';
import type { CreatedProject, ProjectBoard, ProjectBoardDetail, ProjectDetail } from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';
import type { AppDispatch, RootState } from '../store';
import {
  boardViewFetch,
  boardViewFetched,
  boardViewFetchError,
  projectBoardAdded,
  projectBoardRemoved,
  projectBoardRenamed,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
} from './projectsSlice';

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

      const data = await apiFetch<ProjectBoardDetail>(
        `/spa/api/projects/${projectId}/boards/${boardId}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );

      dispatch(boardViewFetched(data));
      return data;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(boardViewFetchError({ message }));
      throw e;
    }
  };
