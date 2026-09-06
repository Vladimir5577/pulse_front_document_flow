import { toast } from '@/components/Toast';
import { computePosition, findBoardCard } from '@/features/Projects/utils/boardCards';
import { apiFetch } from '@/lib/api';
import {
  beginCardMove,
  isCardMoveCurrent,
  markLocalCardAction,
  wasLocalCardActionRecent,
} from '@/redux/projects/cardActionGuard';
import { boardColumnRebalanced } from '@/redux/projects/slices';
import { addProjectMember, describeAddMemberError } from '@/redux/projects/thunks/members';
import { emitTaskViewChanged, notifyCardChanged } from '@/redux/taskView/events';
import {
  cardContextOpened,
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
  BoardCardSubtask,
  KanbanItem,
} from '@/types/features/projects';
import type { AppDispatch, RootState } from '../../store';
import { toggleCardLabel } from './labels';

/**
 * Применяет позиции колонки после серверного ребаланса (GK-01). Ответ move/create
 * и realtime-событие column_rebalanced идут сюда одинаково.
 */
export const applyColumnRebalance = (
  columnKey: string,
  positions: Array<{ id: number; position: number }>,
) =>
  (dispatch: AppDispatch): void => {
    // Срез сделан сервером до более свежего локального move другой карточки:
    // её позицию из снимка не применяем — иначе поздний ответ откатывал бы
    // уже подтверждённое перемещение (FE-44).
    const fresh = positions.filter(
      (item) => !wasLocalCardActionRecent(item.id, REBALANCE_LOCAL_MOVE_WINDOW_MS),
    );
    if (fresh.length === 0) return;
    dispatch(boardColumnRebalanced({ columnKey, positions: fresh }));
  };

/** Окно, в котором локально перемещённую карточку не трогает чужой снимок ребаланса. */
const REBALANCE_LOCAL_MOVE_WINDOW_MS = 3_000;

/**
 * Тело move. Поля prevUpdatedAt больше нет (FE-60): сервер его никогда не
 * читал, и «оптимистичная блокировка» существовала только на бумаге.
 */
export interface PatchBoardCardPayload {
  position: number;
  columnId: number;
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

    const moveResult = await apiFetch<{
      id: number;
      columnId: number;
      position: number;
      updatedAt: string | null;
      completedAt?: string | null;
      completedBy?: { id: number; firstname: string | null; lastname: string | null } | null;
      rebalancedCards?: Array<{ id: number; position: number }>;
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

    // Сервер перенумеровал колонку (GK-01): позиции изменились у ВСЕХ её
    // карточек, точечный патч одной здесь разъехался бы с базой. Применяем
    // срез целиком, до патча самой карточки.
    if (moveResult.rebalancedCards?.length) {
      dispatch(applyColumnRebalance(String(columnId), moveResult.rebalancedCards));
    }

    // Сервер подтвердил ровно то, что мы отправили — обновляем поля НА МЕСТЕ,
    // без перестановки по position: оптимистичный порядок уже верен, а вставка
    // по значению position при дублях позиций может «отбросить» карточку.
    const serverCorrected =
      moveResult.position !== payload.position || moveResult.columnId !== payload.columnId;

    // Колонка «сделано» теперь ставит и снимает отметку на сервере (GK-03):
    // поле приходит в ответе, когда оно изменилось переносом.
    const completionPatch =
      moveResult.completedAt !== undefined
        ? { completedAt: moveResult.completedAt, completedBy: moveResult.completedBy ?? null }
        : {};

    notifyCardChanged(dispatch, {
      id: cardId,
      ...(serverCorrected && { position: moveResult.position }),
      ...completionPatch,
      updatedAt: moveResult.updatedAt,
      columnId,
      columnTitle,
      status: String(columnId),
    });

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
  rebalancedCards?: Array<{ id: number; position: number }>;
}

/** Создаёт карточку в колонке через `POST /spa/api/kanban/cards` и добавляет её в Redux. */
export const createBoardCard = (columnId: number, title: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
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

    // Сервер мог перенумеровать колонку, вставляя карточку сверху (GK-01):
    // позиции соседей берём из ответа, не дожидаясь Mercure.
    if (created.rebalancedCards?.length) {
      dispatch(applyColumnRebalance(String(columnId), created.rebalancedCards));
    }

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

/** Открывает панель задачи: `GET /spa/api/kanban/cards/{id}/standalone`. */
export const openTask = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardDetail> => {
    dispatch(openCardView(cardId));

    try {
      const accessToken = getState().auth.accessToken;
      const data = await apiFetch<BoardCardStandalone>(`/spa/api/kanban/cards/${cardId}/standalone`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const card = data.card;

      // Пока ответ шёл, человек мог открыть другую задачу или закрыть панель.
      // Тогда этот ответ уже неактуален: записать его — значит подменить
      // выбранную карточку прошлой.
      if (getState().taskView.card.cardId !== cardId) {
        return card;
      }

      dispatch(cardViewFetched(card));
      dispatch(
        cardContextOpened({
          projectId: data.projectId,
          memberRole: data.memberRole,
          members: data.members ?? [],
          columns: data.columns ?? [],
          labels: data.labels ?? [],
          doneColumnId: data.doneColumnId,
        }),
      );
      return card;
    } catch (e: unknown) {
      // Ошибка устаревшего запроса не должна гасить уже открытую другую задачу.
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
 * Назначает или снимает исполнителя карточки.
 * `userId === null` — снять исполнителя (`PUT .../assignees` с пустым `user_ids`).
 * Иначе при необходимости добавляет пользователя в проект (`PUT .../projects/{id}/members`)
 * и назначает исполнителем (`PUT .../assignees`, не более одного).
 */
export const setBoardCardAssignee = (cardId: number, userId: number | null) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardAssignee[]> => {
    if (userId != null) {
      const ctx = getState().taskView.context;
      const project = getState().projects.view.data;
      const projectId = ctx.projectId ?? project?.id;
      const members = ctx.projectId != null ? ctx.members : (project?.members ?? []);

      if (projectId == null) {
        throw new Error('Проект не загружен');
      }

      // isMember считается по клиентскому кэшу, который мог устареть; сервер
      // добавляет идемпотентно, а отказ (403 у не-админа) объясняем словами,
      // а не сырым «access_denied» (FE-22).
      const isMember = members.some((member) => member.userId === userId);
      if (!isMember) {
        try {
          await dispatch(addProjectMember(projectId, userId, 'KANBAN_EDITOR'));
        } catch (error) {
          throw new Error(describeAddMemberError(error));
        }
      }
    }

    const accessToken = getState().auth.accessToken;
    const userIds = userId == null ? [] : [userId];

    const data = await apiFetch<SetBoardCardAssigneesResponse>(`/spa/api/kanban/cards/${cardId}/assignees`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_ids: userIds }),
    });

    notifyCardChanged(dispatch, { id: cardId, assignees: data.assignees });

    return data.assignees;
  };

function cardSubtasksPath(cardId: number): string {
  return `/spa/api/kanban/cards/${cardId}/subtasks`;
}

export type DuplicateBoardCardTarget = {
  columnId: number;
  boardId: number;
};

/**
 * Дублирует карточку: POST (заголовок) + PATCH (поля) + исполнитель, метки, подзадачи.
 * Вложения и комментарии не копируются; автор новой карточки — текущий пользователь (бэкенд).
 * Метки копируются только в пределах той же доски (метки привязаны к доске).
 */
export const duplicateBoardCard = (cardId: number, target?: DuplicateBoardCardTarget) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<KanbanItem | null> => {
    const accessToken = getState().auth.accessToken;
    const project = getState().projects.view.data;

    if (!project) {
      throw new Error('Проект не загружен');
    }

    const source = await apiFetch<BoardCardDetail>(`/spa/api/kanban/cards/${cardId}`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const columnId = target?.columnId ?? source.columnId;
    const targetBoardId = target?.boardId ?? source.boardId;
    const currentBoardId = getState().projects.boardView.data?.id;
    const addToCurrentBoard = targetBoardId === currentBoardId;

    let created: CreateBoardCardResponse | KanbanItem | null;
    if (addToCurrentBoard) {
      created = await dispatch(createBoardCard(columnId, source.title));
    } else {
      // ponytail: без cardAdded — карточка на другой доске, в текущий boardView не кладём
      created = await apiFetch<CreateBoardCardResponse>('/spa/api/kanban/cards', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ column_id: columnId, title: source.title }),
      });
    }
    if (!created) return null;

    const newCardId = created.id;

    const patch: UpdateBoardCardPayload = {};
    if (source.description != null) patch.description = source.description;
    if (source.priority != null) patch.priority = source.priority;
    if (source.dueDate != null) patch.dueDate = source.dueDate;
    if (source.borderColor != null) patch.borderColor = source.borderColor;

    if (Object.keys(patch).length > 0) {
      await dispatch(updateBoardCard(newCardId, patch));
    }

    // Исполнителя копируем «по возможности»: если его нет в проекте и добавить
    // нельзя (не админ), дубль остаётся без исполнителя, а не рвёт копирование
    // на полпути с полускопированной карточкой (FE-22).
    let assigneesSkipped = 0;
    const assignee = source.assignees[0];
    if (assignee) {
      try {
        await dispatch(setBoardCardAssignee(newCardId, assignee.id));
      } catch {
        assigneesSkipped += 1;
      }
    }

    if (targetBoardId === source.boardId) {
      for (const label of source.labels) {
        await dispatch(toggleCardLabel(project.id, source.boardId, newCardId, label));
      }
    }

    const sourceSubtasks = source.subtasks ?? [];
    let checklistDone = 0;

    for (const sourceSubtask of sourceSubtasks) {
      let subtask = await apiFetch<BoardCardSubtask>(cardSubtasksPath(newCardId), {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: sourceSubtask.title }),
      });

      const patchBody: Record<string, unknown> = {};
      if (sourceSubtask.isCompleted) {
        patchBody.isCompleted = true;
      }
      if (sourceSubtask.userId != null) {
        const isMember = project.members.some((member) => member.userId === sourceSubtask.userId);
        let canAssign = true;
        if (!isMember) {
          try {
            await dispatch(addProjectMember(project.id, sourceSubtask.userId, 'KANBAN_EDITOR'));
          } catch {
            canAssign = false;
            assigneesSkipped += 1;
          }
        }
        if (canAssign) {
          patchBody.user_id = sourceSubtask.userId;
        }
      }

      if (Object.keys(patchBody).length > 0) {
        subtask = await apiFetch<BoardCardSubtask>(`${cardSubtasksPath(newCardId)}/${subtask.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(patchBody),
        });
      }

      if (subtask.isCompleted) {
        checklistDone += 1;
      }
    }

    if (sourceSubtasks.length > 0 && addToCurrentBoard) {
      notifyCardChanged(dispatch, {
        id: newCardId,
        checklistTotal: sourceSubtasks.length,
        checklistDone,
      });
    }

    if (assigneesSkipped > 0) {
      toast.warning('Часть исполнителей не перенесена: их нет в проекте, а добавить может только администратор проекта.');
    }

    if (!addToCurrentBoard) return null;

    const boardAfter = getState().projects.boardView.data;
    return (
      (boardAfter
        ? Object.values(boardAfter.cardsByColumnId).flat().find((item) => item.id === newCardId)
        : undefined) ?? (created as KanbanItem)
    );
  };

interface ArchiveBoardCardResponse {
  id: number;
  isArchived: boolean;
}

interface CompleteBoardCardResponse {
  id: number;
  completedAt: string | null;
  completedBy: {
    id: number;
    firstname: string | null;
    lastname: string | null;
  } | null;
}

/** Переключает выполнение карточки через `PATCH /spa/api/kanban/cards/{id}/complete`. */
export const completeBoardCard = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<CompleteBoardCardResponse> => {
    const accessToken = getState().auth.accessToken;

    const result = await apiFetch<CompleteBoardCardResponse>(`/spa/api/kanban/cards/${cardId}/complete`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    notifyCardChanged(dispatch, {
      id: cardId,
      completedAt: result.completedAt,
      completedBy: result.completedBy,
    });

    if (result.completedAt) {
      await moveCompletedCardToDoneColumn(dispatch, getState, cardId);
    }

    return result;
  };

async function moveCompletedCardToDoneColumn(
  dispatch: AppDispatch,
  getState: () => RootState,
  cardId: number,
) {
  const board = getState().projects.boardView.data;
  const ctx = getState().taskView.context;
  const card = getState().taskView.card.data;
  const doneColumnId = ctx.projectId != null ? ctx.doneColumnId : board?.doneColumnId;
  const columns = ctx.projectId != null ? ctx.columns : (board?.columns ?? []);
  if (doneColumnId == null) return;

  const found = board ? findBoardCard(board, cardId) : null;
  const columnKey = found?.columnKey ?? (card?.id === cardId ? String(card.columnId) : null);
  const position = found?.card.position ?? (card?.id === cardId ? card.position : null);
  if (columnKey == null || position == null) return;
  if (columnKey === String(doneColumnId)) return;

  const targetColumn = columns.find((column) => column.id === doneColumnId);
  if (!targetColumn) return;

  const targetKey = String(doneColumnId);
  const firstItem = board ? (board.cardsByColumnId[targetKey] ?? [])[0] : undefined;
  const newPosition = computePosition(undefined, firstItem?.position);
  const previous = {
    columnId: Number(columnKey),
    columnTitle: columns.find((column) => String(column.id) === columnKey)?.title ?? '',
    status: columnKey,
    position,
  };

  notifyCardChanged(dispatch, {
    id: cardId,
    columnId: doneColumnId,
    columnTitle: targetColumn.title,
    status: targetKey,
    position: newPosition,
  });

  try {
    await dispatch(
      patchBoardCard(cardId, {
        position: newPosition,
        columnId: doneColumnId,
      }),
    );
  } catch {
    notifyCardChanged(dispatch, { id: cardId, ...previous });
    toast.error('Не удалось переместить задачу в колонку выполненных');
  }
}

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
