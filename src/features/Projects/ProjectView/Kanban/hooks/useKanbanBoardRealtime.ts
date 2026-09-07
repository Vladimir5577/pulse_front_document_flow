'use client';

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { wasLocalCardActionRecent } from '@/redux/projects/cardActionGuard';
import {
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
  boardViewFetched,
} from '@/redux/projects/slices';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import type { AppDispatch, RootState } from '@/redux/store';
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

let boardRefreshInFlight = false;

/**
 * true — колонка известна локально, событие можно применять. false — колонка
 * создана вне этой вкладки; тихо (без скелетона) перезагружаем доску, иначе
 * карточка «испарится» в невидимом ключе cardsByColumnId.
 */
function ensureColumnKnown(columnKey: string | undefined) {
  return (dispatch: AppDispatch, getState: () => RootState): boolean => {
    if (!columnKey) return true;
    const board = getState().projects.boardView.data;
    if (!board) return false;
    if (board.columns.some((col) => String(col.id) === columnKey)) return true;

    const projectId = getState().projects.view.data?.id;
    if (projectId != null && !boardRefreshInFlight) {
      boardRefreshInFlight = true;
      void dispatch(fetchProjectBoardDetail(projectId, board.id))
        .then((detail) => {
          if (getState().projects.view.currentBoardId !== detail.id) return;
          dispatch(boardViewFetched(detail));
        })
        .catch(() => {
          /* следующая попытка — по следующему событию */
        })
        .finally(() => {
          boardRefreshInFlight = false;
        });
    }
    return false;
  };
}

/**
 * Подписывается на realtime-обновления доски через Mercure (EventSource).
 *
 * Слушает топик `/kanban/board/{boardId}` и применяет чужие изменения в Redux
 * теми же экшенами, что и локальные действия — доска читает `cardsByColumnId`
 * напрямую. События, отправленные текущим пользователем, игнорируются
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

      // senderId у Mercure — id ПОЛЬЗОВАТЕЛЯ, вкладки он не различает. Эхо
      // своих действий из этой вкладки отсеиваем по окну недавних локальных
      // действий; события того же пользователя из ДРУГОЙ вкладки применяем —
      // иначе вторая вкладка не синхронизируется вовсе.
      if (currentUserId !== null && data.senderId === currentUserId) {
        const cardId = data.type === 'card_deleted' ? data.cardId : data.card.id;
        if (wasLocalCardActionRecent(cardId)) {
          return;
        }
      }

      if (data.type === 'card_updated') {
        // Частичный патч: применяем как есть, бэкенд прислал только изменённые поля
        // (включая перемещение — position и при смене колонки columnId/columnTitle/status).
        const columnKey =
          data.card.columnId != null
            ? String(data.card.columnId)
            : data.card.status != null
              ? String(data.card.status)
              : undefined;
        if (!dispatch(ensureColumnKnown(columnKey))) {
          return;
        }
        dispatch(boardCardPatched({ card: data.card }));
        return;
      }

      if (data.type === 'card_created') {
        if (!dispatch(ensureColumnKnown(data.card.status))) {
          return;
        }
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
