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
export class AiChatError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

type StreamChatParams = {
  model: string;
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

async function requestChat(messages: ChatRequestMessage[], model: string, signal: AbortSignal): Promise<Response> {
  const init: RequestInit = {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ messages, model, stream: true }),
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
    const body = (await response.json()) as { error?: string; code?: string };
    return new AiChatError(body.error || FALLBACK_ERROR, body.code);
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
    .map((line) => line.slice(5).replace(/^ /, ''))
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
export async function streamChat({ messages, model, signal, onDelta }: StreamChatParams): Promise<void> {
  const response = await requestChat(messages, model, signal);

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
  let previousCR = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      let chunk = decoder.decode(value, { stream: !done });
      if (chunk) {
        const endedWithCR = chunk.endsWith('\r');
        if (previousCR && chunk.startsWith('\n')) chunk = chunk.slice(1);
        previousCR = endedWithCR;
        buffer += chunk.replace(/\r\n?/g, '\n');
      }

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        if (handleEvent(buffer.slice(0, boundary), onDelta)) return;
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf('\n\n');
      }
      if (done) {
        if (handleEvent(buffer, onDelta)) return;
        throw new AiChatError('Ответ ИИ-помощника прервался до завершения', 'stream_interrupted');
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
