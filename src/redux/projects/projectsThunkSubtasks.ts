import { apiFetch } from '@/lib/api';
import type { BoardCardSubtask } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { addProjectMember } from './projectsThunkMembers';
import { boardCardPatched } from './projectsSlice';

function cardSubtasksPath(cardId: number): string {
  return `/spa/api/kanban/cards/${cardId}/subtasks`;
}

/**
 * Счётчик локальных мутаций подзадач по карточке. GET, начатый до мутации,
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

function currentSubtasks(state: RootState['projects'], cardId: number): BoardCardSubtask[] {
  if (state.cardView.data?.id === cardId) {
    return state.cardView.data.subtasks ?? [];
  }

  // Инлайн-редактор на карточке работает без открытого cardView — берём кэш
  // подзадач из item доски (его наполняет fetchBoardCardSubtasks).
  const boardItem = state.boardView.data
    ? Object.values(state.boardView.data.cardsByColumnId)
      .flat()
      .find((item) => item.id === cardId)
    : undefined;
  return boardItem?.subtasks ?? [];
}

/**
 * Пересчитывает счётчики чек-листа карточки, чтобы прогресс-бар на доске
 * (`checklistDone`/`checklistTotal`) оставался синхронным с панелью задачи.
 */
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

/** Загружает подзадачи — `GET /spa/api/kanban/cards/{cardId}/subtasks`. */
export const fetchBoardCardSubtasks = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask[]> => {
    const accessToken = getState().auth.accessToken;
    const epochAtStart = subtasksMutationEpoch.get(cardId) ?? 0;

    const subtasks = await apiFetch<BoardCardSubtask[]>(cardSubtasksPath(cardId), {
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    if ((subtasksMutationEpoch.get(cardId) ?? 0) !== epochAtStart) {
      // Пока GET летел, случилась локальная мутация — снапшот уже устарел.
      return subtasks;
    }

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withSubtaskCounts(subtasks),
        },
      }),
    );

    return subtasks;
  };

/** Создаёт подзадачу — `POST /spa/api/kanban/cards/{cardId}/subtasks`. */
export const createBoardCardSubtask = (cardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    bumpSubtasksMutationEpoch(cardId);
    const accessToken = getState().auth.accessToken;

    const subtask = await apiFetch<BoardCardSubtask>(cardSubtasksPath(cardId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: trimmed }),
    });

    // Повторный bump: отбрасываем и GET, стартовавшие пока летел POST.
    bumpSubtasksMutationEpoch(cardId);
    const subtasks = [...currentSubtasks(getState().projects, cardId), subtask];

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withSubtaskCounts(subtasks),
        },
      }),
    );

    return subtask;
  };

/** Поля, которые можно изменить у подзадачи через `PATCH`. */
export interface BoardCardSubtaskPatch {
  title?: string;
  isCompleted?: boolean;
  /** `number` — назначить исполнителя, `null` — снять. */
  userId?: number | null;
}

/** Изменяет подзадачу — `PATCH /spa/api/kanban/cards/{cardId}/subtasks/{subtaskId}`. */
export const updateBoardCardSubtask = (
  cardId: number,
  subtaskId: number,
  patch: BoardCardSubtaskPatch,
) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardSubtask | null> => {
    if (patch.title !== undefined && !patch.title.trim()) return null;

    bumpSubtasksMutationEpoch(cardId);

    // Назначение исполнителя, которого ещё нет в проекте: сначала добавляем его
    // в проект (как на карточке через setBoardCardAssignee), чтобы он сразу
    // появился в списке участников и в обычном селекте подзадачи.
    if (patch.userId != null) {
      const project = getState().projects.view.data;
      if (project) {
        const isMember = project.members.some((member) => member.userId === patch.userId);
        if (!isMember) {
          await dispatch(addProjectMember(project.id, patch.userId, 'KANBAN_EDITOR'));
        }
      }
    }

    const accessToken = getState().auth.accessToken;

    const body: Record<string, unknown> = {};
    if (patch.title !== undefined) {
      const trimmed = patch.title.trim();
      if (!trimmed) return null;
      body.title = trimmed;
    }
    if (patch.isCompleted !== undefined) {
      body.isCompleted = patch.isCompleted;
    }
    if (patch.userId !== undefined) {
      // API ожидает snake_case: `user_id` (int => назначить, null => снять).
      body.user_id = patch.userId;
    }

    const updated = await apiFetch<BoardCardSubtask>(`${cardSubtasksPath(cardId)}/${subtaskId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    // Повторный bump: отбрасываем и GET, стартовавшие пока летел PATCH.
    bumpSubtasksMutationEpoch(cardId);
    const subtasks = currentSubtasks(getState().projects, cardId).map((subtask) =>
      subtask.id === subtaskId ? updated : subtask,
    );

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withSubtaskCounts(subtasks),
        },
      }),
    );

    return updated;
  };

/** Удаляет подзадачу — `DELETE /spa/api/kanban/cards/{cardId}/subtasks/{subtaskId}`. */
export const deleteBoardCardSubtask = (cardId: number, subtaskId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    bumpSubtasksMutationEpoch(cardId);
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${cardSubtasksPath(cardId)}/${subtaskId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    // Повторный bump: отбрасываем и GET, стартовавшие пока летел DELETE.
    bumpSubtasksMutationEpoch(cardId);
    const subtasks = currentSubtasks(getState().projects, cardId).filter(
      (subtask) => subtask.id !== subtaskId,
    );

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withSubtaskCounts(subtasks),
        },
      }),
    );
  };
