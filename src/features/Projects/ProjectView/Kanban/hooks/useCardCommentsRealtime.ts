'use client';

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  applyRealtimeCommentCreated,
  applyRealtimeCommentDeleted,
  applyRealtimeCommentUpdated,
} from '@/redux/projects/projectsThunkComments';
import type { BoardCardComment } from '@/types/features/projects';
import { resolveMercureUrl } from './mercureUrl';

/** Создание комментария (бэкенд: CommentController, type=comment_created). */
interface CommentCreatedEvent {
  type: 'comment_created';
  comment: BoardCardComment;
  senderId: number;
}

/** Редактирование комментария (type=comment_updated). */
interface CommentUpdatedEvent {
  type: 'comment_updated';
  comment: BoardCardComment;
  senderId: number;
}

/** Удаление комментария (type=comment_deleted). */
interface CommentDeletedEvent {
  type: 'comment_deleted';
  commentId: number;
  senderId: number;
}

type CardCommentEvent = CommentCreatedEvent | CommentUpdatedEvent | CommentDeletedEvent;

/**
 * Подписывается на realtime-обновления комментариев (чата) открытой карточки.
 *
 * Топик `/kanban/card/{cardId}/comments`; слушают только те, у кого открыт
 * сайдбар этой задачи. Чужие события применяются в Redux теми же экшенами, что
 * и локальные действия. Собственное эхо отфильтровывается по senderId —
 * локально комментарий уже добавлен оптимистично.
 *
 * При cardId === null (карточка закрыта) подписка не создаётся; при смене карточки
 * старое соединение закрывается и открывается новое на нужный топик.
 */
export function useCardCommentsRealtime(cardId: number | null): void {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);

  useEffect(() => {
    const mercureUrl = resolveMercureUrl();
    if (!mercureUrl || cardId === null || !Number.isFinite(cardId)) {
      return;
    }

    let url: URL;
    try {
      url = new URL(mercureUrl);
    } catch {
      return;
    }
    url.searchParams.append('topic', `/kanban/card/${cardId}/comments`);

    const source = new EventSource(url);

    source.onmessage = (event: MessageEvent<string>) => {
      let data: CardCommentEvent;
      try {
        data = JSON.parse(event.data) as CardCommentEvent;
      } catch {
        return;
      }

      // Игнорируем собственное эхо — локально это действие уже применено.
      if (currentUserId !== null && data.senderId === currentUserId) {
        return;
      }

      if (data.type === 'comment_created') {
        dispatch(applyRealtimeCommentCreated(cardId, data.comment));
        return;
      }

      if (data.type === 'comment_updated') {
        dispatch(applyRealtimeCommentUpdated(cardId, data.comment));
        return;
      }

      if (data.type === 'comment_deleted') {
        dispatch(applyRealtimeCommentDeleted(cardId, data.commentId));
        return;
      }
    };

    return () => {
      source.close();
    };
  }, [cardId, currentUserId, dispatch]);
}
