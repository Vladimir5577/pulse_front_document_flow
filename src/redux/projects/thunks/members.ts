import { apiFetch } from '@/lib/api';
import type { ProjectMember } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import { cardContextMembersReplaced } from '@/redux/taskView/slices';
import {
  projectMemberRemoved,
  projectMembersReplaced,
  projectMemberUpdated,
} from '../slices';

/** Элемент тела `PUT /spa/api/kanban/projects/{id}/members`. */
interface ProjectMemberInput {
  userId: number;
  role: string;
}

/** Ответ `PUT /spa/api/kanban/projects/{id}/members`. */
interface ReplaceProjectMembersResponse {
  members: ProjectMember[];
}

/** Ответ `DELETE /spa/api/kanban/projects/{id}/members/{userId}`. */
interface RemoveProjectMemberResponse {
  success: boolean;
}

/** Ответ `PATCH /spa/api/kanban/projects/{id}/members/{userId}`. */
interface UpdateProjectMemberRoleResponse {
  member: ProjectMember;
}

function toMemberInput(member: ProjectMember): ProjectMemberInput | null {
  if (member.userId == null) {
    return null;
  }

  return {
    userId: member.userId,
    role: member.isOwner ? 'KANBAN_ADMIN' : (member.role ?? 'KANBAN_EDITOR'),
  };
}

export const replaceProjectMembers = (projectId: number, members: ProjectMemberInput[]) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ReplaceProjectMembersResponse> => {
    const accessToken = getState().auth.accessToken;

    const response = await apiFetch<ReplaceProjectMembersResponse>(
      `/spa/api/kanban/projects/${projectId}/members`,
      {
        method: 'PUT',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ members }),
      },
    );

    dispatch(projectMembersReplaced(response.members));
    if (getState().taskView.context.projectId === projectId) {
      dispatch(cardContextMembersReplaced(response.members));
    }

    return response;
  };

/**
 * Добавляет одного участника через `POST /spa/api/kanban/projects/{id}/members`.
 *
 * Раньше состав собирался из клиентского кэша и уходил PUT-ом целиком (FE-04):
 * пока админ держал проект открытым, участники, добавленные коллегой, и
 * повышенные роли молча откатывались при первом же назначении исполнителя.
 * Точечная вставка на сервере идемпотентна; ответ — актуальный состав.
 */
export const addProjectMember = (
  projectId: number,
  userId: number,
  role: string = 'KANBAN_EDITOR',
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ReplaceProjectMembersResponse> => {
    const accessToken = getState().auth.accessToken;

    const response = await apiFetch<ReplaceProjectMembersResponse>(
      `/spa/api/kanban/projects/${projectId}/members`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user_id: userId, role }),
        // 403 у не-админа объясняем сами (см. вызывающие), общий тост не нужен.
        isCustomErrorHandler: true,
      },
    );

    dispatch(projectMembersReplaced(response.members));
    if (getState().taskView.context.projectId === projectId) {
      dispatch(cardContextMembersReplaced(response.members));
    }

    return response;
  };

/** Текст для пользователя, когда добавить участника в проект не удалось (FE-22). */
export function describeAddMemberError(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  if (status === 403) {
    return 'Добавить участника в проект может только администратор проекта.';
  }
  return 'Не удалось добавить пользователя в проект.';
}

/**
 * Синхронизирует состав участников проекта с переданным набором `userIds`.
 * — Пользователи из `userIds`, отсутствующие в проекте, добавляются с ролью `role`.
 * — Участники, которых нет в `userIds`, удаляются.
 * — Владелец проекта всегда сохраняется, даже если его нет в `userIds`.
 * — Существующим участникам сохраняются их текущие роли.
 * Возвращает счётчики добавленных и удалённых участников.
 */
export const syncProjectMembers = (
  projectId: number,
  userIds: number[],
  role: string = 'KANBAN_EDITOR',
) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<{ addedCount: number; removedCount: number }> => {
    const project = getState().projects.view.data;

    if (!project || project.id !== projectId) {
      throw new Error('Проект не загружен');
    }

    const currentMembers = project.members
      .map(toMemberInput)
      .filter((member): member is ProjectMemberInput => member != null);

    const currentById = new Map(currentMembers.map((member) => [member.userId, member]));
    const ownerMember = project.members.find((member) => member.isOwner);
    const ownerId = ownerMember?.userId ?? null;

    const targetIds = new Set<number>(userIds);
    if (ownerId != null) {
      targetIds.add(ownerId);
    }

    const nextMembers: ProjectMemberInput[] = Array.from(targetIds).map((userId) => {
      const existing = currentById.get(userId);
      if (existing) {
        return existing;
      }

      return { userId, role };
    });

    const currentIds = new Set(currentMembers.map((member) => member.userId));
    const addedCount = Array.from(targetIds).filter((id) => !currentIds.has(id)).length;
    const removedCount = currentMembers.filter((member) => !targetIds.has(member.userId)).length;

    if (addedCount === 0 && removedCount === 0) {
      return { addedCount: 0, removedCount: 0 };
    }

    await dispatch(replaceProjectMembers(projectId, nextMembers));

    return { addedCount, removedCount };
  };

export const updateProjectMemberRole = (projectId: number, userId: number, role: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<UpdateProjectMemberRoleResponse> => {
    const accessToken = getState().auth.accessToken;

    const response = await apiFetch<UpdateProjectMemberRoleResponse>(
      `/spa/api/kanban/projects/${projectId}/members/${userId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role }),
      },
    );

    dispatch(projectMemberUpdated(response.member));
    if (getState().taskView.context.projectId === projectId) {
      const members = getState().taskView.context.members.map((member) =>
        member.userId === userId ? response.member : member,
      );
      dispatch(cardContextMembersReplaced(members));
    }

    return response;
  };

export const removeProjectMember = (projectId: number, userId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<RemoveProjectMemberResponse> => {
    const accessToken = getState().auth.accessToken;

    const response = await apiFetch<RemoveProjectMemberResponse>(
      `/spa/api/kanban/projects/${projectId}/members/${userId}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    dispatch(projectMemberRemoved(userId));
    if (getState().taskView.context.projectId === projectId) {
      dispatch(
        cardContextMembersReplaced(
          getState().taskView.context.members.filter((member) => member.userId !== userId),
        ),
      );
    }

    return response;
  };
