/**
 * Защита канбан-карточек от рассинхронизации:
 * - per-card счётчик move-запросов: поздний ответ сервера на уже «перекрытый»
 *   новым перемещением запрос не должен переставлять карточку по устаревшим
 *   координатам;
 * - отметки недавних локальных действий: Mercure шлёт senderId = id пользователя
 *   (не вкладки), поэтому эхо своих действий отличаем от действий того же
 *   пользователя в другой вкладке по окну недавности.
 */

const moveSeqByCard = new Map<number, number>();
const lastLocalActionAtByCard = new Map<number, number>();

/** Регистрирует новый move карточки, возвращает его порядковый номер. */
export function beginCardMove(cardId: number): number {
  const seq = (moveSeqByCard.get(cardId) ?? 0) + 1;
  moveSeqByCard.set(cardId, seq);
  markLocalCardAction(cardId);
  return seq;
}

/** true, если seq — последний зарегистрированный move этой карточки. */
export function isCardMoveCurrent(cardId: number, seq: number): boolean {
  return moveSeqByCard.get(cardId) === seq;
}

export function getCardMoveSeq(cardId: number): number {
  return moveSeqByCard.get(cardId) ?? 0;
}

/** Отмечает локальное действие с карточкой (move/create/delete/archive). */
export function markLocalCardAction(cardId: number): void {
  lastLocalActionAtByCard.set(cardId, Date.now());
}

const LOCAL_ACTION_ECHO_WINDOW_MS = 15_000;

/**
 * true, если карточку недавно трогали в ЭТОЙ вкладке — такое realtime-событие
 * от текущего пользователя считаем эхом и не применяем.
 */
export function wasLocalCardActionRecent(
  cardId: number,
  windowMs: number = LOCAL_ACTION_ECHO_WINDOW_MS,
): boolean {
  const at = lastLocalActionAtByCard.get(cardId);
  return at !== undefined && Date.now() - at < windowMs;
}
