import { apiFetch } from '@/lib/api';
import type { ProjectBoard, ProjectDetail } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import {
  projectBoardAdded,
  projectBoardRemoved,
  projectBoardRenamed,
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
} from './projectsSlice';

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
