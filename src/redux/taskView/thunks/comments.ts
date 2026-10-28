import { countChatTimelineItems } from '@/features/Projects/utils/commentsUtils';
import { apiFetch } from '@/lib/api';
import type { BoardCardAttachment, BoardCardComment } from '@/types/features/projects';
import type { CommentReadersResponse } from '@/types/features/taskView';
import {
  cardCommentReadersFetchError,
  cardCommentReadersFetched,
  cardCommentReadersLoading,
} from '@/redux/taskView/slices';
import { notifyCardChanged } from '@/redux/taskView/events';
import type { AppDispatch, RootState } from '../../store';

function cardCommentsPath(cardId: number): string {
  return `/spa/api/kanban/cards/${cardId}/comments`;
}

function authHeaders(accessToken: string | null): HeadersInit {
  return { Authorization: `Bearer ${accessToken}` };
}

function currentComments(state: RootState['taskView'], cardId: number): BoardCardComment[] {
  if (state.card.data?.id !== cardId) {
    return [];
  }

  return state.card.data.comments ?? [];
}

function currentAttachments(state: RootState['taskView'], cardId: number): BoardCardAttachment[] {
  if (state.card.data?.id !== cardId) {
    return [];
  }

  return state.card.data.attachments ?? [];
}

function withChatTimelineCount(
  comments: BoardCardComment[],
  attachments: BoardCardAttachment[],
): { comments: BoardCardComment[]; commentsCount: number } {
  return { comments, commentsCount: countChatTimelineItems(comments, attachments) };
}

/** Загружает комментарии — `GET /spa/api/kanban/cards/{cardId}/comments`. */
export const fetchBoardCardComments = (cardId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<BoardCardComment[] | null> => {
    if (getState().taskView.card.cardId !== cardId) {
      return null;
    }

    try {
      const accessToken = getState().auth.accessToken;

      const comments = await apiFetch<BoardCardComment[]>(cardCommentsPath(cardId), {
        credentials: 'include',
        headers: authHeaders(accessToken),
        isCustomErrorHandler: true,
      });

      if (getState().taskView.card.cardId !== cardId) {
        return comments;
      }

      const attachments = currentAttachments(getState().taskView, cardId);

      notifyCardChanged(dispatch, {
        id: cardId,
        ...withChatTimelineCount(comments, attachments),
      });

      return comments;
    } catch {
      return null;
    }
  };

/** Создаёт комментарий — `POST /spa/api/kanban/cards/{cardId}/comments`. */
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

    const state = getState().taskView;
    // Комната задачи может принести этот комментарий раньше ответа POST.
    const current = currentComments(state, cardId);
    const comments = current.some((item) => item.id === comment.id)
      ? current.map((item) => (item.id === comment.id ? comment : item))
      : [...current, comment];
    const attachments = currentAttachments(state, cardId);

    const lastReadCommentId = Math.max(state.card.data?.lastReadCommentId ?? 0, comment.id);

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withChatTimelineCount(comments, attachments),
      lastReadCommentId,
    });

    return comment;
  };

/** Двигает водяной знак прочтения — `POST .../comments/read`. */
export const markBoardCardCommentsRead = (cardId: number, lastCommentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    if (lastCommentId <= 0) return;

    const state = getState().taskView;
    if (state.card.cardId !== cardId) return;
    if ((state.card.data?.lastReadCommentId ?? 0) >= lastCommentId) return;

    try {
      const accessToken = getState().auth.accessToken;
      await apiFetch(`${cardCommentsPath(cardId)}/read`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...authHeaders(accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ lastCommentId }),
        isCustomErrorHandler: true,
      });
    } catch {
      return;
    }

    if (getState().taskView.card.cardId !== cardId) return;
    if ((getState().taskView.card.data?.lastReadCommentId ?? 0) >= lastCommentId) return;

    notifyCardChanged(dispatch, { id: cardId, lastReadCommentId: lastCommentId });
  };

/** Кто видел комментарий — `GET .../comments/{commentId}/readers`. */
export const fetchBoardCardCommentReaders = (cardId: number, commentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<CommentReadersResponse> => {
    if (getState().taskView.card.cardId !== cardId) {
      return [];
    }

    dispatch(cardCommentReadersLoading({ commentId }));

    try {
      const accessToken = getState().auth.accessToken;
      const items = await apiFetch<CommentReadersResponse>(
        `${cardCommentsPath(cardId)}/${commentId}/readers`,
        {
          credentials: 'include',
          headers: authHeaders(accessToken),
          isCustomErrorHandler: true,
        },
      );

      if (getState().taskView.card.cardId !== cardId) {
        return items;
      }

      dispatch(cardCommentReadersFetched({ commentId, items }));
      return items;
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Не удалось загрузить список';
      dispatch(cardCommentReadersFetchError({ commentId, message }));
      throw e;
    }
  };

/** Редактирует комментарий — `PUT /spa/api/kanban/cards/{cardId}/comments/{commentId}`. */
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

    const comments = currentComments(getState().taskView, cardId).map((comment) =>
      comment.id === commentId ? updated : comment,
    );

    notifyCardChanged(dispatch, {
      id: cardId,
      comments,
    });

    return updated;
  };

/** Удаляет комментарий — `DELETE /spa/api/kanban/cards/{cardId}/comments/{commentId}`. */
export const deleteBoardCardComment = (cardId: number, commentId: number) =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const accessToken = getState().auth.accessToken;

    await apiFetch(`${cardCommentsPath(cardId)}/${commentId}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders(accessToken),
    });

    const state = getState().taskView;
    const comments = currentComments(state, cardId).filter((comment) => comment.id !== commentId);
    const attachments = currentAttachments(state, cardId);

    notifyCardChanged(dispatch, {
      id: cardId,
      ...withChatTimelineCount(comments, attachments),
    });
  };

