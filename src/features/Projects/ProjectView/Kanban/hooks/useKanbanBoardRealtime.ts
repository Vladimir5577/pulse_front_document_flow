'use client';

import { useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import {
  clearMercureTokenCache,
  getCachedMercureToken,
  getCachedMercureTokenExpiry,
  setCachedMercureToken,
} from '@/lib/mercureTokenCache';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { wasLocalCardActionRecent } from '@/redux/projects/cardActionGuard';
import {
  boardCardPatched,
  boardItemAdded,
  boardItemRemoved,
  boardViewFetched,
} from '@/redux/projects/slices';
import { applyColumnRebalance } from '@/redux/taskView/thunks/cards';
import { fetchProjectBoardDetail } from '@/redux/projects/thunks/boards';
import type { AppDispatch, RootState } from '@/redux/store';
import { findBoardCard } from '@/features/Projects/utils/boardCards';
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

/**
 * Колонка перенумерована на сервере (GK-01): позиции ВСЕХ её активных карточек.
 * Применяется целиком — точечный патч одной карточки здесь разъехался бы с базой.
 */
interface ColumnRebalancedEvent {
  type: 'column_rebalanced';
  columnId: number;
  cards: Array<{ id: number; position: number }>;
  senderId: number;
}

type KanbanBoardEvent = CardUpdatedEvent | CardCreatedEvent | CardDeletedEvent | ColumnRebalancedEvent;

/** Ответ GET /spa/api/mercure/token — подписной JWT для хаба (FE-02 / SEC-03). */
interface MercureTokenResponse {
  token: string;
  expiresIn: number;
}

/**
 * Кэш подписного токена на вкладку: один на все доски до истечения. Хаб
 * больше не пускает анонимов, а EventSource не умеет слать заголовки, поэтому
 * JWT уезжает query-параметром `authorization` — хаб принимает его наравне с
 * заголовком.
 */
async function getMercureToken(accessToken: string | null): Promise<string | null> {
  const cachedToken = getCachedMercureToken();
  if (cachedToken) {
    return cachedToken;
  }
  try {
    const response = await apiFetch<MercureTokenResponse>('/spa/api/mercure/token', {
      method: 'GET',
      credentials: 'include',
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      isCustomErrorHandler: true,
    });
    setCachedMercureToken(response.token, response.expiresIn);
    return response.token;
  } catch {
    return null;
  }
}

/**
 * true — колонка известна локально, событие можно применять. false — колонка
 * создана вне этой вкладки; тихо (без скелетона) перезагружаем доску, иначе
 * карточка «испарится» в невидимом ключе cardsByColumnId.
 *
 * refreshInFlight — ref хука, а не модульная переменная (FE-46): зависший
 * запрос раньше блокировал досинхронизацию во всём приложении навсегда.
 */
function ensureColumnKnown(columnKey: string | undefined, refreshInFlight: { current: boolean }) {
  return (dispatch: AppDispatch, getState: () => RootState): boolean => {
    if (!columnKey) return true;
    const board = getState().projects.boardView.data;
    if (!board) return false;
    if (board.columns.some((col) => String(col.id) === columnKey)) return true;

    const projectId = getState().projects.view.data?.id;
    if (projectId != null && !refreshInFlight.current) {
      refreshInFlight.current = true;
      const requestedBoardId = board.id;
      void dispatch(fetchProjectBoardDetail(projectId, requestedBoardId))
        .then((detail) => {
          // Пользователь мог переключить вкладку доски, пока летел запрос:
          // отставший ответ не должен подменить текущую доску предыдущей.
          if (getState().projects.view.currentBoardId !== requestedBoardId) return;
          if (getState().projects.boardView.data?.id !== requestedBoardId) return;
          dispatch(boardViewFetched(detail));
        })
        .catch(() => {
          /* следующая попытка — по следующему событию */
        })
        .finally(() => {
          refreshInFlight.current = false;
        });
    }
    return false;
  };
}

/**
 * Эхо собственного действия (FE-58). Сервер кладёт в патч updatedAt, а локальная
 * карточка хранит то, что записал ответ HTTP: событие с тем же или более старым
 * updatedAt — это эхо (или отставший дубль), новее — действие того же
 * пользователя из другой вкладки/устройства, его надо применить. Для событий
 * без версии (created/deleted) остаётся короткое окно недавних локальных
 * действий; оба редьюсера идемпотентны.
 */
function isOwnEcho(
  data: KanbanBoardEvent,
  currentUserId: number | null,
  getState: () => RootState,
): boolean {
  if (currentUserId === null || data.senderId !== currentUserId) return false;

  if (data.type === 'card_updated') {
    const board = getState().projects.boardView.data;
    const local = board ? findBoardCard(board, data.card.id)?.card : undefined;
    if (local?.updatedAt && data.card.updatedAt) {
      // Одной даты мало: счётчик комментариев и метки меняются без updatedAt
      // карточки, и патч из другой вкладки той же учётки выглядел бы эхом.
      // Эхо — это «не новее» И карточку недавно трогали в ЭТОЙ вкладке.
      return (
        Date.parse(data.card.updatedAt) <= Date.parse(local.updatedAt)
        && wasLocalCardActionRecent(data.card.id)
      );
    }
    return wasLocalCardActionRecent(data.card.id, ECHO_WINDOW_WITHOUT_VERSION_MS);
  }
  if (data.type === 'column_rebalanced') {
    // Ребаланс из своего же move уже применён из HTTP-ответа; повторное
    // применение тех же позиций безвредно, так что эхо не отсеиваем.
    return false;
  }
  const cardId = data.type === 'card_deleted' ? data.cardId : data.card.id;
  return wasLocalCardActionRecent(cardId, ECHO_WINDOW_WITHOUT_VERSION_MS);
}

const ECHO_WINDOW_WITHOUT_VERSION_MS = 2_000;
/** Пауза перед повторной попыткой взять токен / переподключиться. */
const TOKEN_RETRY_MS = 5_000;
/** За сколько до истечения JWT пересоздаём подписку. */
const TOKEN_REFRESH_MARGIN_MS = 60_000;

/**
 * Подписывается на realtime-обновления доски через Mercure (EventSource).
 *
 * Слушает топик `/kanban/board/{boardId}` и применяет чужие изменения в Redux
 * теми же экшенами, что и локальные действия — доска читает `cardsByColumnId`
 * напрямую. События, отправленные текущим пользователем, отсеиваются как эхо
 * по версии карточки (updatedAt), см. isOwnEcho.
 *
 * Подписка аутентифицированная (FE-02 / SEC-03): хаб запущен без директивы
 * `anonymous`, подписной JWT берётся у Symfony (/spa/api/mercure/token) и
 * передаётся query-параметром `authorization` — EventSource не умеет слать
 * заголовки. Без токена подписка не открывается.
 */
export function useKanbanBoardRealtime(boardId: number): void {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const refreshInFlight = useRef(false);

  useEffect(() => {
    const mercureUrl = resolveMercureUrl();
    if (!mercureUrl || !Number.isFinite(boardId)) {
      return;
    }

    let url: URL;
    try {
      url = new URL(mercureUrl, typeof window !== 'undefined' ? window.location.origin : undefined);
    } catch {
      return;
    }
    url.searchParams.append('topic', `/kanban/board/${boardId}`);

    let source: EventSource | null = null;
    let cancelled = false;
    let reconnectTimer: number | null = null;
    let lastEventId = '';

    const clearTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const scheduleReconnect = (delayMs: number) => {
      clearTimer();
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, delayMs);
    };

    /**
     * Подключение с живым JWT. Токен живёт час; EventSource переподключился бы
     * сам, но с тем же URL и протухшим токеном — и получал бы 401 до
     * перезагрузки страницы. Поэтому за минуту до истечения и при обрыве с
     * истёкшим токеном пересоздаём подписку с новым токеном, сохранив
     * lastEventID, чтобы хаб дослал пропущенное.
     */
    const connect = async () => {
      if (cancelled) return;
      const token = await getMercureToken(accessToken);
      if (cancelled) return;
      if (!token) {
        scheduleReconnect(TOKEN_RETRY_MS);
        return;
      }
      url.searchParams.set('authorization', token);
      if (lastEventId) {
        url.searchParams.set('lastEventID', lastEventId);
      }
      source?.close();
      source = new EventSource(url);

      const expiresAt = getCachedMercureTokenExpiry();
      if (expiresAt > 0) {
        scheduleReconnect(Math.max(TOKEN_RETRY_MS, expiresAt - Date.now() - TOKEN_REFRESH_MARGIN_MS));
      }

      source.onerror = () => {
        if (cancelled) return;
        // Обрыв с истёкшим (или почти) токеном: штатный ретрай EventSource
        // бесполезен — берём новый токен и пересоздаём соединение.
        if (getCachedMercureTokenExpiry() <= Date.now() + TOKEN_REFRESH_MARGIN_MS) {
          clearMercureTokenCache();
          source?.close();
          scheduleReconnect(TOKEN_RETRY_MS);
        }
      };

      source.onmessage = (event: MessageEvent<string>) => {
        if (event.lastEventId) {
          lastEventId = event.lastEventId;
        }
        let data: KanbanBoardEvent;
        try {
          data = JSON.parse(event.data) as KanbanBoardEvent;
        } catch {
          return;
        }

        dispatch((innerDispatch: AppDispatch, getState: () => RootState) => {
          if (isOwnEcho(data, currentUserId, getState)) {
            return;
          }

          if (data.type === 'column_rebalanced') {
            // Через общий thunk: он не трогает карточки, которые эта вкладка
            // только что переместила (поздний снимок не откатит новый move).
            innerDispatch(applyColumnRebalance(String(data.columnId), data.cards));
            return;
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
            if (!innerDispatch(ensureColumnKnown(columnKey, refreshInFlight))) {
              return;
            }
            innerDispatch(boardCardPatched({ card: data.card }));
            return;
          }

          if (data.type === 'card_created') {
            if (!innerDispatch(ensureColumnKnown(data.card.status, refreshInFlight))) {
              return;
            }
            innerDispatch(boardItemAdded(data.card));
            return;
          }

          if (data.type === 'card_deleted') {
            innerDispatch(boardItemRemoved(data.cardId));
            return;
          }
        });
      };
    };

    void connect();

    return () => {
      cancelled = true;
      clearTimer();
      source?.close();
      refreshInFlight.current = false;
    };
  }, [boardId, currentUserId, accessToken, dispatch]);
}
