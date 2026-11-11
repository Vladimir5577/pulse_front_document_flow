import { apiFetch } from '@/lib/api';
import { userProjectAdded, userProjectRemoved, userProjectUpdated } from '@/redux/auth/authSlice';
import type { CreatedProject, ProjectDetail, UpdatedProject } from '@/types/features/projects';
import type { KanbanProjectNavItem } from '@/types/global';
import type { AppDispatch, RootState } from '../../store';
import {
  projectViewFetch,
  projectViewFetched,
  projectViewFetchError,
  projectViewPatched,
} from '../slices';

export const createProject = (name: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<CreatedProject | null> => {
    const accessToken = getState().auth.accessToken;

    const project = await apiFetch<CreatedProject>('/spa/api/kanban/projects', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name }),
      isCustomErrorHandler: true,
    });

    const navItem: KanbanProjectNavItem = {
      id: project.id,
      name: project.name,
      description: project.description,
      isOwner: project.isOwner,
      isProjectAdmin: project.isProjectAdmin,
      entryBoardId: project.entryBoardId,
      entryHref: `/projects/${project.id}`,
      folderId: null,
      position:
        (getState().auth.user?.projects ?? []).reduce(
          (max, item) => Math.max(max, item.position ?? 0),
          0,
        ) + 1,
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

    await apiFetch<DeleteProjectResponse>(`/spa/api/kanban/projects/${projectId}`, {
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

    const updated = await apiFetch<UpdatedProject>(`/spa/api/kanban/projects/${projectId}`, {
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

export const fetchProjectById = (id: number, includeArchived = false) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    try {
      dispatch(projectViewFetch({ id, includeArchived }));

      const accessToken = getState().auth.accessToken;
      const archived = includeArchived ? '?includeArchived=1' : '';

      const data = await apiFetch<ProjectDetail>(`/spa/api/kanban/projects/${id}${archived}`, {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (getState().projects.view.requestedId !== id) {
        return data;
      }

      dispatch(projectViewFetched(data));
      return data;
    } catch (e: unknown) {
      if (getState().projects.view.requestedId !== id) {
        throw e;
      }
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(projectViewFetchError({ message }));
      throw e;
    }
  };

