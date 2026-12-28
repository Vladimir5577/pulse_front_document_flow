import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import { apiFetch } from '@/lib/api';
import { addProjectMember } from '@/redux/projects/thunks/members';
import { emitTaskViewChanged, notifyCardChanged, type TaskViewCardPatch } from '@/redux/taskView/events';
import type {
  BoardCardChild,
  BoardCardDetail,
  BoardCardSubtask,
  ProjectMember,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';

function cardPath(cardId: number): string {
  return `/spa/api/kanban/cards/${cardId}`;
}

/**
 * Счётчик локальных мутаций подзадач по родителю. GET, начатый до мутации,
 * несёт устаревший снапшот и не должен затирать её результат — при изменении
 * счётчика за время полёта запроса fetchBoardCardSubtasks не пишет в стор.
 */
const subtasksMutationEpoch = new Map<number, number>();

function bumpSubtasksMutationEpoch(cardId: number): void {
  subtasksMutationEpoch.set(cardId, (subtasksMutationEpoch.get(cardId) ?? 0) + 1);
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function projectMembers(state: RootState): ProjectMember[] {
  const ctx = state.taskView.context;
  if (ctx.members.length) return ctx.members;
  return state.projects.view.data?.members ?? [];
}

function assigneeName(userId: number | null, members: ProjectMember[]): string | null {
  if (userId == null) return null;
  const member = members.find((item) => item.userId === userId);
  return member ? formatProjectMemberName(member) : null;
}

type ChildLike = {
  id: number;
  title: string;
  position: number;
  completedAt?: string | null;
  assigneeIds?: number[];
  assignees?: { id: number; name: string }[];
};

export function mapChildToSubtask(
  child: ChildLike,
  members: ProjectMember[] = [],
): BoardCardSubtask {
  const assignee = child.assignees?.[0];
  const userId = assignee?.id ?? child.assigneeIds?.[0] ?? null;
  const completed = child.completedAt != null;
  return {
    id: child.id,
    title: child.title,
    position: child.position,
    isCompleted: completed,
    status: completed ? 'done' : 'to_do',
    userId,
    userName: assignee?.name ?? assigneeName(userId, members),
  };
}

export function mapChildrenToSubtasks(
  children: BoardCardChild[] | undefined,
  members: ProjectMember[] = [],
): BoardCardSubtask[] {
  return (children ?? []).map((child) => mapChildToSubtask(child, members));
}

export function withMappedSubtasks(
  card: BoardCardDetail,
  members: ProjectMember[] = [],
): BoardCardDetail {
  if (card.subtasks?.length) return card;
  return { ...card, subtasks: mapChildrenToSubtasks(card.children, members) };
}

function currentSubtasks(state: RootState, cardId: number): BoardCardSubtask[] {
  if (state.taskView.card.data?.id === cardId) {
    return state.taskView.card.data.subtasks ?? [];
  }

  const boardItem = state.projects.boardView.data
    ? Object.values(state.projects.boardView.data.cardsByColumnId)
      .flat()
      .find((item) => item.id === cardId)
    : undefined;
  return boardItem?.subtasks ?? [];
}

function withSubtaskCounts(subtasks: BoardCardSubtask[]): {
  subtasks: BoardCardSubtask[];
  checklistTotal: number;
  checklistDone: number;
} {
  return {
    subtasks,
    checklistTotal: subtasks.length,
    checklistDone: subtasks.filter((subtask) => subtask.isCompleted).length,
  };
}

/** Загружает детей карточки — `GET /spa/api/kanban/cards/{cardId}` → children[]. */
export const fetchBoardCardSubtasks = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask[]> => {
    const accessToken = getState().auth.accessToken;
    const epochAtStart = subtasksMutationEpoch.get(cardId) ?? 0;

    const card = await apiFetch<BoardCardDetail>(cardPath(cardId), {
      credentials: 'include',
      headers: authHeaders(accessToken),
    });
    const subtasks = mapChildrenToSubtasks(card.children, projectMembers(getState()));

    if ((subtasksMutationEpoch.get(cardId) ?? 0) !== epochAtStart) {
      return subtasks;
    }

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withSubtaskCounts(subtasks),
    });

    return subtasks;
  };

/** Создаёт ребёнка — `POST /spa/api/kanban/cards` с parent_id. */
export const createBoardCardSubtask = (cardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    bumpSubtasksMutationEpoch(cardId);
    const accessToken = getState().auth.accessToken;

    const created = await apiFetch<BoardCardDetail>('/spa/api/kanban/cards', {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ parent_id: cardId, title: trimmed }),
    });

    bumpSubtasksMutationEpoch(cardId);
    const subtask = mapChildToSubtask(created, projectMembers(getState()));
    const subtasks = [...currentSubtasks(getState(), cardId), subtask];

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withSubtaskCounts(subtasks),
    });

    return subtask;
  };

/** Поля, которые можно изменить у подзадачи. */
export interface BoardCardSubtaskPatch {
  title?: string;
  isCompleted?: boolean;
  /** `number` — назначить исполнителя, `null` — снять. */
  userId?: number | null;
}

/** Изменяет ребёнка через /cards/{id}: title, complete, assignees. */
export const updateBoardCardSubtask = (
  cardId: number,
  subtaskId: number,
  patch: BoardCardSubtaskPatch,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask | null> => {
    if (patch.title !== undefined && !patch.title.trim()) return null;

    bumpSubtasksMutationEpoch(cardId);

    if (patch.userId != null) {
      const ctx = getState().taskView.context;
      const project = getState().projects.view.data;
      const projectId = ctx.projectId ?? project?.id;
      const members = ctx.projectId != null ? ctx.members : (project?.members ?? []);
      if (projectId != null) {
        const isMember = members.some((member) => member.userId === patch.userId);
        if (!isMember) {
          await dispatch(addProjectMember(projectId, patch.userId, 'KANBAN_EDITOR'));
        }
      }
    }

    const accessToken = getState().auth.accessToken;
    const headers = {
      ...authHeaders(accessToken),
      'Content-Type': 'application/json',
    };
    const members = projectMembers(getState());
    let updated: BoardCardSubtask | null =
      currentSubtasks(getState(), cardId).find((item) => item.id === subtaskId) ?? null;
    const subtaskPatch: TaskViewCardPatch = { id: subtaskId };
    let hasSubtaskPatch = false;

    if (patch.title !== undefined) {
      const card = await apiFetch<BoardCardDetail>(cardPath(subtaskId), {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ title: patch.title.trim() }),
      });
      updated = mapChildToSubtask(card, members);
      subtaskPatch.title = card.title;
      hasSubtaskPatch = true;
    }

    if (patch.isCompleted !== undefined) {
      if (!updated || updated.isCompleted !== patch.isCompleted) {
        const card = await apiFetch<BoardCardDetail>(`${cardPath(subtaskId)}/complete`, {
          method: 'PATCH',
          credentials: 'include',
          headers: authHeaders(accessToken),
        });
        updated = mapChildToSubtask(card, members);
        subtaskPatch.completedAt = card.completedAt;
        hasSubtaskPatch = true;
      }
    }

    if (patch.userId !== undefined) {
      const data = await apiFetch<{ assignees: { id: number; name: string }[] }>(
        `${cardPath(subtaskId)}/assignees`,
        {
          method: 'PUT',
          credentials: 'include',
          headers,
          body: JSON.stringify({ user_ids: patch.userId == null ? [] : [patch.userId] }),
        },
      );
      const assignee = data.assignees[0];
      updated = {
        ...(updated ?? {
          id: subtaskId,
          title: '',
          position: 0,
          isCompleted: false,
          status: 'to_do',
          userId: null,
          userName: null,
        }),
        userId: assignee?.id ?? null,
        userName: assignee?.name ?? null,
      };
    }

    if (!updated) return null;

    bumpSubtasksMutationEpoch(cardId);
    const subtasks = currentSubtasks(getState(), cardId).map((subtask) =>
      subtask.id === subtaskId ? updated : subtask,
    );

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withSubtaskCounts(subtasks),
    });
    if (hasSubtaskPatch) {
      emitTaskViewChanged({ kind: 'card', card: subtaskPatch });
    }

    return updated;
  };

/** Удаляет ребёнка — `DELETE /spa/api/kanban/cards/{subtaskId}`. */
export const deleteBoardCardSubtask = (cardId: number, subtaskId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    bumpSubtasksMutationEpoch(cardId);
    const accessToken = getState().auth.accessToken;

    await apiFetch(cardPath(subtaskId), {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    bumpSubtasksMutationEpoch(cardId);
    const subtasks = currentSubtasks(getState(), cardId).filter(
      (subtask) => subtask.id !== subtaskId,
    );

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withSubtaskCounts(subtasks),
    });
  };
