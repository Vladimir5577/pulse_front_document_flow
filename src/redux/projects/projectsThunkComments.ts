import { countChatTimelineItems } from '@/features/Projects/utils/commentsUtils';
import { apiFetch } from '@/lib/api';
import type { BoardCardAttachment, BoardCardComment } from '@/types/features/projects';
import type { AppDispatch, RootState } from '../store';
import { boardCardPatched } from './projectsSlice';

function cardCommentsPath(cardId: number): string {
  return `/spa/api/cards/${cardId}/comments`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function currentComments(state: RootState['projects'], cardId: number): BoardCardComment[] {
  if (state.cardView.data?.id !== cardId) {
    return [];
  }

  return state.cardView.data.comments ?? [];
}

function currentAttachments(state: RootState['projects'], cardId: number): BoardCardAttachment[] {
  if (state.cardView.data?.id !== cardId) {
    return [];
  }

  return state.cardView.data.attachments ?? [];
}

function withChatTimelineCount(
  comments: BoardCardComment[],
  attachments: BoardCardAttachment[],
): { comments: BoardCardComment[]; commentsCount: number } {
  return { comments, commentsCount: countChatTimelineItems(comments, attachments) };
}

/** Загружает комментарии — `GET /spa/api/cards/{cardId}/comments`. */
export const fetchBoardCardComments = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardComment[] | null> => {
    if (getState().projects.cardView.cardId !== cardId) {
      return null;
    }

    try {
      const accessToken = getState().auth.accessToken;

      const comments = await apiFetch<BoardCardComment[]>(cardCommentsPath(cardId), {
        credentials: 'include',
        headers: authHeaders(accessToken),
        isCustomErrorHandler: true,
      });

      if (getState().projects.cardView.cardId !== cardId) {
        return comments;
      }

      const attachments = currentAttachments(getState().projects, cardId);

      dispatch(
        boardCardPatched({
          card: {
            id: cardId,
            ...withChatTimelineCount(comments, attachments),
          },
        }),
      );

      return comments;
    } catch {
      return null;
    }
  };

/** Создаёт комментарий — `POST /spa/api/cards/{cardId}/comments`. */
export const createBoardCardComment = (cardId: number, body: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardComment | null> => {
    const trimmed = body.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const comment = await apiFetch<BoardCardComment>(cardCommentsPath(cardId), {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: trimmed }),
    });

    const state = getState().projects;
    const comments = [...currentComments(state, cardId), comment];
    const attachments = currentAttachments(state, cardId);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withChatTimelineCount(comments, attachments),
        },
      }),
    );

    return comment;
  };

/** Редактирует комментарий — `PUT /spa/api/cards/{cardId}/comments/{commentId}`. */
export const updateBoardCardComment = (cardId: number, commentId: number, body: string) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardComment | null> => {
    const trimmed = body.trim();
    if (!trimmed) return null;

    const accessToken = getState().auth.accessToken;

    const updated = await apiFetch<BoardCardComment>(`${cardCommentsPath(cardId)}/${commentId}`, {
      method: 'PUT',
      credentials: 'include',
      headers: {
        ...authHeaders(accessToken),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ body: trimmed }),
    });

    const comments = currentComments(getState().projects, cardId).map((comment) =>
      comment.id === commentId ? updated : comment,
    );

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          comments,
        },
      }),
    );

    return updated;
  };

/** Удаляет комментарий — `DELETE /spa/api/cards/{cardId}/comments/{commentId}`. */
export const deleteBoardCardComment = (cardId: number, commentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${cardCommentsPath(cardId)}/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    const state = getState().projects;
    const comments = currentComments(state, cardId).filter((comment) => comment.id !== commentId);
    const attachments = currentAttachments(state, cardId);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withChatTimelineCount(comments, attachments),
        },
      }),
    );
  };

/**
 * Применяет пришедший по Mercure новый комментарий (создан другим пользователем).
 * Срабатывает, только если открыта именно эта карточка; дубликаты по id отбрасываются.
 */
export const applyRealtimeCommentCreated = (cardId: number, comment: BoardCardComment) =>
  (dispatch: AppDispatch, getState: () => RootState): void => {
    const state = getState().projects;
    if (state.cardView.cardId !== cardId) return;

    const existing = currentComments(state, cardId);
    if (existing.some((c) => c.id === comment.id)) return;

    const comments = [...existing, comment];
    const attachments = currentAttachments(state, cardId);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withChatTimelineCount(comments, attachments),
        },
      }),
    );
  };

/** Применяет пришедшее по Mercure редактирование комментария. */
export const applyRealtimeCommentUpdated = (cardId: number, comment: BoardCardComment) =>
  (dispatch: AppDispatch, getState: () => RootState): void => {
    const state = getState().projects;
    if (state.cardView.cardId !== cardId) return;

    const comments = currentComments(state, cardId).map((c) =>
      c.id === comment.id ? comment : c,
    );

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          comments,
        },
      }),
    );
  };

/** Применяет пришедшее по Mercure удаление комментария. */
export const applyRealtimeCommentDeleted = (cardId: number, commentId: number) =>
  (dispatch: AppDispatch, getState: () => RootState): void => {
    const state = getState().projects;
    if (state.cardView.cardId !== cardId) return;

    const comments = currentComments(state, cardId).filter((c) => c.id !== commentId);
    const attachments = currentAttachments(state, cardId);

    dispatch(
      boardCardPatched({
        card: {
          id: cardId,
          ...withChatTimelineCount(comments, attachments),
        },
      }),
    );
  };
