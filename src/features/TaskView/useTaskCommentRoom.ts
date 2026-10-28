'use client';

import { useEffect, useRef } from 'react';
import { useStore } from 'react-redux';

import { countChatTimelineItems } from '@/features/Projects/utils/commentsUtils';
import { subscribeMercure } from '@/lib/mercure';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { notifyCardChanged } from '@/redux/taskView/events';
import type { AppDispatch, RootState } from '@/redux/store';
import type { BoardCardComment } from '@/types/features/projects';

type CommentRoomEvent =
  | { type: 'comment_created' | 'comment_updated'; cardId: number; comment: BoardCardComment }
  | { type: 'comment_deleted'; cardId: number; commentId: number };

type ApplyResult = 'applied' | 'ignored' | 'wait';

function isComment(value: unknown): value is BoardCardComment {
  if (!value || typeof value !== 'object') return false;
  const comment = value as BoardCardComment;
  return typeof comment.id === 'number' && typeof comment.body === 'string';
}

function nextComments(comments: BoardCardComment[], event: CommentRoomEvent): BoardCardComment[] | null {
  if (event.type === 'comment_deleted') {
    if (!comments.some((item) => item.id === event.commentId)) return null;
    return comments.filter((item) => item.id !== event.commentId);
  }
  if (!isComment(event.comment)) return null;

  const index = comments.findIndex((item) => item.id === event.comment.id);
  if (event.type === 'comment_created' && index >= 0) return null;
  if (index >= 0) {
    const next = comments.slice();
    next[index] = event.comment;
    return next;
  }
  return [...comments, event.comment];
}

function applyCommentRoomMessage(
  dispatch: AppDispatch,
  getState: () => RootState,
  cardId: number,
  raw: string,
): ApplyResult {
  let event: CommentRoomEvent;
  try {
    event = JSON.parse(raw) as CommentRoomEvent;
  } catch {
    return 'ignored';
  }
  if (
    event.cardId !== cardId ||
    (event.type !== 'comment_created' &&
      event.type !== 'comment_updated' &&
      event.type !== 'comment_deleted')
  ) {
    return 'ignored';
  }

  const view = getState().taskView.card;
  if (view.cardId !== cardId) return 'ignored';
  if (view.data?.id !== cardId) return view.error ? 'ignored' : 'wait';

  const next = nextComments(view.data.comments ?? [], event);
  if (!next) return 'ignored';

  notifyCardChanged(dispatch, {
    id: cardId,
    comments: next,
    commentsCount: countChatTimelineItems(next, view.data.attachments ?? []),
  });
  return 'applied';
}

/** Комната `/kanban/card/{id}` живёт, пока открыта эта задача. */
export function useTaskCommentRoom(cardId: number | null): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const loadedId = useAppSelector((state) =>
    state.taskView.card.data?.id === cardId ? cardId : null,
  );
  const queued = useRef<string[]>([]);

  useEffect(() => {
    queued.current = [];
    if (cardId == null) return;

    return subscribeMercure(`/kanban/card/${cardId}`, {
      onMessage: (raw) => {
        if (applyCommentRoomMessage(dispatch, store.getState, cardId, raw) === 'wait') {
          queued.current.push(raw);
        }
      },
    });
  }, [cardId, dispatch, store]);

  useEffect(() => {
    if (loadedId == null || cardId == null) return;
    const pending = queued.current.splice(0);
    for (const raw of pending) {
      if (applyCommentRoomMessage(dispatch, store.getState, cardId, raw) === 'wait') {
        queued.current.push(raw);
      }
    }
  }, [loadedId, cardId, dispatch, store]);
}
