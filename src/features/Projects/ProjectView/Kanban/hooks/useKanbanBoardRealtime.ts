'use client';

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
} from '@/redux/projects/projectsSlice';
import type { KanbanItem } from '@/types/features/projects';
import { resolveMercureUrl } from '../../../utils/mercureUrl';

/**
 * Полезная нагрузка частичного обновления карточки (бэкенд: card_updated).
 *
 * card — патч: всегда есть id, плюс только реально изменённые поля KanbanItem.
 * Сюда же входит перемещение (position и, при смене колонки, columnId/columnTitle/status) —
 * отдельного события card_moved больше нет.
 */
interface CardUpdatedEvent {
  type: 'card_updated';
  card: Partial<KanbanItem> & {
    id: number;
    columnId?: number;
    columnTitle?: string;
  };
  senderId: number;
}

/** Полезная нагрузка события создания карточки (бэкенд: CardController::publishCardCreated). */
interface CardCreatedEvent {
  type: 'card_created';
  card: KanbanItem;
  senderId: number;
}

/** Полезная нагрузка события удаления карточки (бэкенд: CardController::publishCardDeleted). */
interface CardDeletedEvent {
  type: 'card_deleted';
  cardId: number;
  senderId: number;
}

type KanbanBoardEvent = CardUpdatedEvent | CardCreatedEvent | CardDeletedEvent;

/**
 * Подписывается на realtime-обновления доски через Mercure (EventSource).
 *
 * Слушает топик `/kanban/board/{boardId}` и применяет чужие изменения в Redux
 * теми же экшенами, что и локальные действия — `useSyncKanbanFromRedux` дорисует
 * визуальный список. События, отправленные текущим пользователем, игнорируются
 * (защита от «эха» собственного перемещения).
 *
 * Подписка анонимная: Mercure-хаб запущен с директивой `anonymous`, поэтому JWT
 * для чтения не требуется. EventSource не умеет слать заголовки, и проксирование
 * next.config сюда не применяется — нужен прямой публичный URL хаба.
 */
export function useKanbanBoardRealtime(boardId: number): void {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);

  useEffect(() => {
    const mercureUrl = resolveMercureUrl();
    if (!mercureUrl || !Number.isFinite(boardId)) {
      return;
    }

    let url: URL;
    try {
      url = new URL(mercureUrl);
    } catch {
      return;
    }
    url.searchParams.append('topic', `/kanban/board/${boardId}`);

    const source = new EventSource(url);

    source.onmessage = (event: MessageEvent<string>) => {
      let data: KanbanBoardEvent;
      try {
        data = JSON.parse(event.data) as KanbanBoardEvent;
      } catch {
        return;
      }

      // Игнорируем собственное эхо — локально это действие уже применено оптимистично.
      if (currentUserId !== null && data.senderId === currentUserId) {
        return;
      }

      if (data.type === 'card_updated') {
        // Частичный патч: применяем как есть, бэкенд прислал только изменённые поля
        // (включая перемещение — position и при смене колонки columnId/columnTitle/status).
        dispatch(boardCardPatched({ card: data.card }));
        return;
      }

      if (data.type === 'card_created') {
        dispatch(boardItemAdded(data.card));
        return;
      }

      if (data.type === 'card_deleted') {
        dispatch(boardItemRemoved(data.cardId));
        return;
      }
    };

    return () => {
      source.close();
    };
  }, [boardId, currentUserId, dispatch]);
}
