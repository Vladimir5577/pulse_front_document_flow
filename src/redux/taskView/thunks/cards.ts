import { applyCardPositions } from '@/features/Projects/utils/boardCards';
import { apiFetch } from '@/lib/api';
import { beginCardMove, isCardMoveCurrent, markLocalCardAction } from '@/redux/projects/cardActionGuard';
import { writeHistoryQuery } from '@/features/Projects/utils/projectViewPaths';
import { boardCardsByColumnReplaced, historyViewClosed } from '@/redux/projects/slices';
import { addProjectMember } from '@/redux/projects/thunks/members';
import { emitTaskViewChanged, notifyCardChanged } from '@/redux/taskView/events';
import {
  cardContextOpened,
  cardPatched,
  cardViewFetchError,
  cardViewFetched,
  openCardView,
  resetCardContext,
  resetCardView,
} from '@/redux/taskView/slices';
import type {
  BoardCardAssignee,
  BoardCardDetail,
  BoardCardStandalone,
  KanbanItem,
} from '@/types/features/projects';
import type { OpenTaskContext } from '@/types/features/taskView';
import type { AppDispatch, RootState } from '../../store';
import { mapChildrenToSubtasks, withMappedSubtasks } from './subtasks';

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
    const moveSeq = beginCardMove(cardId);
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
      rebalancedCards: { id: number; position: number }[] | null;
    }>(`/spa/api/kanban/cards/${cardId}/move`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    // Карточку успели переместить ещё раз, пока летел этот запрос: применять
    // его ответ нельзя — он вернул бы карточку на устаревшую позицию.
    if (!isCardMoveCurrent(cardId, moveSeq)) {
      return null;
    }

    const board = getState().projects.boardView.data;
    const rebalanced = moveResult.rebalancedCards;
    // Ребаланс переписал position всей колонки. Ставим числа на место, порядок
    // массивов не трогаем: optimistic DnD уже верен, а insertByPosition среди
    // ещё старых соседей утащит карточку. Mercure-эхо тех же id глушим.
    if (rebalanced?.length && board) {
      dispatch(boardCardsByColumnReplaced(applyCardPositions(board.cardsByColumnId, rebalanced)));
      for (const item of rebalanced) {
        markLocalCardAction(item.id);
      }
    }

    const existing = board
      ? Object.values(board.cardsByColumnId).flat().find((it) => it.id === cardId)
      : undefined;
    const card = getState().taskView.card.data;
    if (!existing && card?.id !== cardId) {
      return null;
    }

    const columnId = moveResult.columnId;
    const columnTitle =
      board?.columns.find((col) => col.id === columnId)?.title ??
      getState().taskView.context.columns.find((col) => col.id === columnId)?.title ??
      card?.columnTitle ??
      '';

    // Сервер подтвердил ровно то, что мы отправили — обновляем поля НА МЕСТЕ,
    // без перестановки по position: оптимистичный порядок уже верен, а вставка
    // по значению position при дублях позиций может «отбросить» карточку.
    const serverCorrected =
      moveResult.position !== payload.position || moveResult.columnId !== payload.columnId;

    notifyCardChanged(dispatch, {
      id: cardId,
      ...(serverCorrected && !rebalanced?.length && { position: moveResult.position }),
      updatedAt: moveResult.updatedAt,
      columnId,
      columnTitle,
      status: String(columnId),
    });

    if (rebalanced?.length) {
      const open = getState().taskView.card.data;
      if (open) {
        const openPosition = rebalanced.find((item) => item.id === open.id)?.position;
        if (openPosition !== undefined) {
          dispatch(cardPatched({ id: open.id, position: openPosition }));
        }
      }
    }

    if (!existing) {
      return null;
    }

    return {
      ...existing,
      position: moveResult.position,
      updatedAt: moveResult.updatedAt,
      status: String(columnId),
    };
  };

interface CreateBoardCardResponse {
  id: number;
  title: string;
  position: number;
  columnId: number;
}

/** Создаёт карточку в колонке через `POST /spa/api/kanban/cards` и добавляет её в Redux. */
export const createBoardCard = (columnId: number, title: string) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const created = await apiFetch<CreateBoardCardResponse>('/spa/api/kanban/cards', {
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
      borderColor: null,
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
      completedAt: null,
      updatedAt: null,
      status: String(created.columnId),
    };

    markLocalCardAction(item.id);
    emitTaskViewChanged({ kind: 'cardAdded', card: item });
    return item;
  };

interface UpdateBoardCardResponse {
  id: number;
  title: string;
  updatedAt: string | null;
}

/** Обновляет заголовок карточки через `PATCH /spa/api/kanban/cards/{id}`. */
export const updateBoardCardTitle = (cardId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<UpdateBoardCardResponse | null> => {
    const trimmed = title.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const updated = await apiFetch<UpdateBoardCardResponse>(`/spa/api/kanban/cards/${cardId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: trimmed }),
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      title: updated.title,
      updatedAt: updated.updatedAt,
    });

    return updated;
  };

/** Контекст с уже загруженных проекта и доски — тогда `standalone` не нужен. */
export function openTaskContextFromProject(state: RootState): OpenTaskContext | null {
  const project = state.projects.view.data;
  const board = state.projects.boardView.data;
  if (!project || !board) return null;
  return {
    projectId: project.id,
    boardId: board.id,
    memberRole: project.memberRole,
    members: project.members,
    columns: board.columns,
    labels: board.labels ?? [],
    doneColumnId: board.doneColumnId,
  };
}

/**
 * Открывает панель задачи.
 * С контекстом доски — `GET /spa/api/kanban/cards/{id}`.
 * Без него (`/my`, уведомления, архив) — `.../standalone`.
 */
export const openTask = (cardId: number, context?: OpenTaskContext | null) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardDetail> => {
    dispatch(historyViewClosed());
    writeHistoryQuery(false);
    dispatch(openCardView(cardId));

    try {
      const accessToken = getState().auth.accessToken;
      const headers = { Authorization: `Bearer ${accessToken}` };

      let card: BoardCardDetail;
      let opened: OpenTaskContext;

      if (context) {
        card = await apiFetch<BoardCardDetail>(`/spa/api/kanban/cards/${cardId}`, {
          credentials: 'include',
          headers,
        });
        if (context.boardId != null && card.boardId !== context.boardId) {
          // Карточка с архивной/другой доски или другого проекта — берём её реальный контекст.
          const data = await apiFetch<BoardCardStandalone>(`/spa/api/kanban/cards/${cardId}/standalone`, {
            credentials: 'include',
            headers,
          });
          card = data.card;
          opened = {
            projectId: data.projectId,
            memberRole: data.memberRole,
            members: data.members ?? [],
            columns: data.columns ?? [],
            labels: data.labels ?? [],
            doneColumnId: data.doneColumnId,
          };
        } else {
          opened = context;
        }
      } else {
        const data = await apiFetch<BoardCardStandalone>(`/spa/api/kanban/cards/${cardId}/standalone`, {
          credentials: 'include',
          headers,
        });
        card = data.card;
        opened = {
          projectId: data.projectId,
          memberRole: data.memberRole,
          members: data.members ?? [],
          columns: data.columns ?? [],
          labels: data.labels ?? [],
          doneColumnId: data.doneColumnId,
        };
      }

      card = withMappedSubtasks(card, opened.members);

      // Пока ответ шёл, могли открыть другую задачу или закрыть панель.
      if (getState().taskView.card.cardId !== cardId) {
        return card;
      }

      dispatch(cardViewFetched(card));
      dispatch(
        cardContextOpened({
          projectId: opened.projectId,
          memberRole: opened.memberRole,
          members: opened.members,
          columns: opened.columns,
          labels: opened.labels ?? [],
          doneColumnId: opened.doneColumnId,
        }),
      );
      return card;
    } catch (e: unknown) {
      if (getState().taskView.card.cardId !== cardId) {
        throw e;
      }

      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(cardViewFetchError({ message }));
      dispatch(resetCardContext());
      throw e;
    }
  };

export const closeTask = () => (dispatch: AppDispatch) => {
  dispatch(resetCardContext());
  dispatch(resetCardView());
};

/** Панель с доски: контекст из Redux, карточка — `GET .../cards/{id}`. */
export const openTaskFromBoard = (cardId: number) =>
  (dispatch: AppDispatch, getState: () => RootState) =>
    dispatch(openTask(cardId, openTaskContextFromProject(getState())));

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

/** Обновляет несколько полей карточки одним `PATCH /spa/api/kanban/cards/{id}`. */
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

    const updated = await apiFetch<UpdateBoardCardFullResponse>(`/spa/api/kanban/cards/${cardId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      ...(updated.title !== undefined && { title: updated.title }),
      ...(updated.description !== undefined && { description: updated.description }),
      ...(updated.priority !== undefined && { priority: updated.priority }),
      ...(updated.priorityLabel !== undefined && { priorityLabel: updated.priorityLabel }),
      ...(updated.priorityColor !== undefined && { priorityColor: updated.priorityColor }),
      ...(updated.dueDate !== undefined && { dueDate: updated.dueDate }),
      ...(updated.borderColor !== undefined && { borderColor: updated.borderColor }),
      updatedAt: updated.updatedAt,
    });
  };

interface SetBoardCardAssigneesResponse {
  assignees: BoardCardAssignee[];
}

/**
 * Заменяет исполнителей карточки.
 * Пустой `userIds` снимает всех (`PUT .../assignees` с пустым `user_ids`).
 * Кого ещё нет в проекте, добавляет редактором (`PUT .../projects/{id}/members`).
 */
export const setBoardCardAssignees = (cardId: number, userIds: number[]) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardAssignee[]> => {
    const uniqueIds = [...new Set(userIds.filter((id) => Number.isFinite(id) && id > 0))];

    if (uniqueIds.length > 0) {
      const ctx = getState().taskView.context;
      const project = getState().projects.view.data;
      const projectId = ctx.projectId ?? project?.id;
      const members = ctx.projectId != null ? ctx.members : (project?.members ?? []);

      if (projectId == null) {
        throw new Error('Проект не загружен');
      }

      for (const userId of uniqueIds) {
        const isMember = members.some((member) => member.userId === userId);
        if (!isMember) {
          await dispatch(addProjectMember(projectId, userId, 'KANBAN_EDITOR'));
        }
      }
    }

    const accessToken = getState().auth.accessToken;
    const data = await apiFetch<SetBoardCardAssigneesResponse>(`/spa/api/kanban/cards/${cardId}/assignees`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_ids: uniqueIds }),
    });

    notifyCardChanged(dispatch, { id: cardId, assignees: data.assignees });

    return data.assignees;
  };

export type DuplicateBoardCardTarget = {
  columnId: number;
  boardId: number;
};

/**
 * Дублирует карточку одним запросом. Метки, исполнители, выполнение,
 * вложения и комментарии не копируются.
 */
export const duplicateBoardCard = (cardId: number, target?: DuplicateBoardCardTarget) =>
  async (_dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
    const accessToken = getState().auth.accessToken;
    const currentBoardId = getState().projects.boardView.data?.id;

    const created = await apiFetch<BoardCardDetail>(`/spa/api/kanban/cards/${cardId}/duplicate`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(target?.columnId != null ? { column_id: target.columnId } : {}),
    });

    if (currentBoardId == null || created.boardId !== currentBoardId) {
      return null;
    }

    const subtasks = created.subtasks?.length
      ? created.subtasks
      : mapChildrenToSubtasks(created.children);
    const item: KanbanItem = {
      id: created.id,
      title: created.title,
      description: created.description,
      position: created.position,
      priority: created.priority,
      dueDate: created.dueDate,
      labels: created.labels,
      assignees: created.assignees,
      checklistTotal: subtasks.length,
      checklistDone: subtasks.filter((subtask) => subtask.isCompleted).length,
      commentsCount: created.comments?.length ?? 0,
      borderColor: created.borderColor,
      completedAt: created.completedAt,
      updatedAt: created.updatedAt,
      status: String(created.columnId),
      subtasks,
    };

    markLocalCardAction(item.id);
    emitTaskViewChanged({ kind: 'cardAdded', card: item });
    return item;
  };

/** Переносит карточку на колонку другой доски. Метки доски не переносятся. */
export const transferBoardCard = (cardId: number, columnId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`/spa/api/kanban/cards/${cardId}/transfer`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ column_id: columnId }),
    });

    markLocalCardAction(cardId);
    if (getState().taskView.card.cardId === cardId) {
      dispatch(resetCardContext());
      dispatch(resetCardView());
    }
    emitTaskViewChanged({ kind: 'cardRemoved', cardId });
  };

interface ArchiveBoardCardResponse {
  id: number;
  isArchived: boolean;
}

/** Переключает выполнение карточки через `PATCH /spa/api/kanban/cards/{id}/complete`. */
export const completeBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardDetail> => {
    const accessToken = getState().auth.accessToken;

    const result = await apiFetch<BoardCardDetail>(`/spa/api/kanban/cards/${cardId}/complete`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      completedAt: result.completedAt,
      completedBy: result.completedBy,
      columnId: result.columnId,
      columnTitle: result.columnTitle,
      status: String(result.columnId),
      position: result.position,
      updatedAt: result.updatedAt,
    });

    return result;
  };

/** Переключает архив карточки через `PATCH /spa/api/kanban/cards/{id}/archive`. */
export const archiveBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<ArchiveBoardCardResponse> => {
    const accessToken = getState().auth.accessToken;

    const result = await apiFetch<ArchiveBoardCardResponse>(`/spa/api/kanban/cards/${cardId}/archive`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (result.isArchived) {
      markLocalCardAction(cardId);
      if (getState().taskView.card.cardId === cardId) {
        dispatch(resetCardContext());
        dispatch(resetCardView());
      }
      emitTaskViewChanged({ kind: 'cardRemoved', cardId });
    }

    return result;
  };

/** Удаляет карточку через `DELETE /spa/api/kanban/cards/{id}`. */
export const deleteBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`/spa/api/kanban/cards/${cardId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    markLocalCardAction(cardId);
    if (getState().taskView.card.cardId === cardId) {
      dispatch(resetCardContext());
      dispatch(resetCardView());
    }
    emitTaskViewChanged({ kind: 'cardRemoved', cardId });
  };
