import { apiFetch } from '@/lib/api';
import {
  userProjectMoved,
  userProjectNavReordered,
  userProjectsReplaced,
} from '@/redux/auth/authSlice';
import type { KanbanProjectNavItem } from '@/types/global';
import type { AppDispatch, RootState } from '@/redux/store';

interface MoveProjectApiItem {
  id: number;
  name: string;
  description: string | null;
  isOwner: boolean;
  isProjectAdmin: boolean;
  entryBoardId: number | null;
  folderId: number | null;
  position: number;
}

interface MoveProjectResponse {
  id: number;
  folderId: number | null;
  position: number;
  rebalancedProjects: MoveProjectApiItem[] | null;
}

function mapMoveProjectsToNav(projects: MoveProjectApiItem[]): KanbanProjectNavItem[] {
  return projects.map((project) => ({
    ...project,
    entryHref: `/projects/${project.id}`,
  }));
}

export const reorderProjectNavItem = (projectId: number, newIndex: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const snapshot = getState().auth.user?.projects;
    if (!snapshot) {
      return;
    }

    dispatch(userProjectNavReordered({ projectId, newIndex }));

    const project = getState().auth.user?.projects.find((item) => item.id === projectId);
    if (!project) {
      dispatch(userProjectsReplaced(snapshot));
      return;
    }

    const accessToken = getState().auth.accessToken;

    try {
      const result = await apiFetch<MoveProjectResponse>(`/spa/api/kanban/projects/${projectId}/move`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          folderId: project.folderId ?? null,
          position: project.position,
        }),
      });

      if (result.rebalancedProjects) {
        dispatch(userProjectsReplaced(mapMoveProjectsToNav(result.rebalancedProjects)));
        return;
      }

      dispatch(
        userProjectMoved({
          id: result.id,
          folderId: result.folderId,
          position: result.position,
        }),
      );
    } catch {
      dispatch(userProjectsReplaced(snapshot));
    }
  };
