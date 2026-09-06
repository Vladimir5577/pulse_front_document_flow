import { refreshTokenWithLock } from '@/lib/api';
import { store } from '@/redux/store';

const CHAT_ENDPOINT = '/spa/api/ai/chat';

const FALLBACK_ERROR = 'Не удалось получить ответ ИИ-помощника';

/**
 * Часть сообщения: текст или картинка. Формат — Anthropic Messages API,
 * прокси содержимое не трогает и передаёт как есть.
 */
export type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }
  | { type: 'document'; source: { type: 'base64'; media_type: 'application/pdf'; data: string } };

export type ChatRequestMessage = {
  role: 'user' | 'assistant';
  content: string | ChatContentPart[];
};

/** Ошибка с текстом, который можно показать пользователю как есть. */
export class AiChatError extends Error {}

/**
 * Поток закрылся, не прислав ни `[DONE]`, ни `message_stop`. Текст, который
 * успел прийти, — валидный, но неполный: вызывающий его сохраняет и помечает.
 */
export class AiChatTruncatedError extends AiChatError {
  constructor() {
    super('Ответ оборвался: соединение закрылось до конца генерации');
  }
}

type StreamChatParams = {
  messages: ChatRequestMessage[];
  signal: AbortSignal;
  onDelta: (chunk: string) => void;
};

function authHeaders(): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${store.getState().auth.accessToken}`,
  };
}

async function requestChat(messages: ChatRequestMessage[], signal: AbortSignal): Promise<Response> {
  const init: RequestInit = {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ messages, stream: true }),
    signal,
  };

  const response = await fetch(CHAT_ENDPOINT, init);
  if (response.status !== 401) {
    return response;
  }

  // Стриминг не проходит через apiFetch, поэтому обновление токена повторяем
  // здесь: без этого чат молча ломается, как только истечёт access token.
  if ((await refreshTokenWithLock()) !== 'ok') {
    return response;
  }

  return fetch(CHAT_ENDPOINT, { ...init, headers: authHeaders() });
}

async function failure(response: Response): Promise<AiChatError> {
  try {
    const body = (await response.json()) as { error?: string };
    return new AiChatError(body.error || FALLBACK_ERROR);
  } catch {
    return new AiChatError(FALLBACK_ERROR);
  }
}

type StreamEvent = {
  type?: string;
  delta?: { type?: string; text?: string };
  error?: { message?: string } | string;
  /** Ответ целиком, когда стриминга не было. */
  content?: Array<{ type?: string; text?: string }>;
};

/** Собирает текст из ответа, полученного одним куском. */
function contentOf(payload: StreamEvent): string {
  return (payload.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('');
}

function asError(payload: StreamEvent): AiChatError | null {
  if (!payload.error) return null;
  const message = typeof payload.error === 'string' ? payload.error : payload.error.message;
  return new AiChatError(message || FALLBACK_ERROR);
}

/**
 * Разбирает одно SSE-событие. Возвращает true, когда поток закончился.
 * Прокси сообщает об обрыве уже начатого ответа через `event: error` —
 * статусом это сделать нельзя, заголовки к тому моменту уже ушли.
 */
function handleEvent(raw: string, onDelta: (chunk: string) => void): boolean {
  const data = raw
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim())
    .join('\n');

  if (!data) return false;
  if (data === '[DONE]') return true;

  let event: StreamEvent;
  try {
    event = JSON.parse(data) as StreamEvent;
  } catch {
    return false;
  }

  const error = asError(event);
  if (error) throw error;

  // Claude через этот шлюз всегда думает вслух: `thinking` включён
  // принудительно и параметром не выключается. Поэтому берём только text_delta,
  // иначе в чат полезли бы англоязычные рассуждения модели.
  if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
    if (event.delta.text) onDelta(event.delta.text);
  }

  return event.type === 'message_stop';
}

/**
 * Отправляет диалог в прокси и отдаёт ответ по мере генерации.
 *
 * Работает и когда шлюз стриминг не поддержал: тогда вместо SSE придёт
 * обычный JSON, и весь ответ уедет в onDelta одним куском.
 */
export async function streamChat({ messages, signal, onDelta }: StreamChatParams): Promise<void> {
  const response = await requestChat(messages, signal);

  if (!response.ok) {
    throw await failure(response);
  }

  const isStream = response.headers.get('Content-Type')?.includes('text/event-stream');
  if (!isStream || !response.body) {
    const payload = (await response.json()) as StreamEvent;
    const error = asError(payload);
    if (error) throw error;

    const content = contentOf(payload);
    if (!content) throw new AiChatError('ИИ-помощник вернул пустой ответ');
    onDelta(content);
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

    let boundary = buffer.indexOf('\n\n');
    while (boundary !== -1) {
      const finished = handleEvent(buffer.slice(0, boundary), onDelta);
      buffer = buffer.slice(boundary + 2);
      if (finished) return;
      boundary = buffer.indexOf('\n\n');
    }
  }

  // Хвост декодера: без финального decode() последняя незавершённая
  // UTF-8 последовательность потерялась бы вместе с символом.
  buffer += decoder.decode().replace(/\r\n/g, '\n');

  // Последнее событие без завершающей пустой строки.
  if (buffer.trim() && handleEvent(buffer, onDelta)) return;

  // Досюда доходим, только если поток закрылся без `[DONE]` и `message_stop`.
  // Раньше обрыв выглядел как успешно дописанный ответ.
  throw new AiChatTruncatedError();
}
