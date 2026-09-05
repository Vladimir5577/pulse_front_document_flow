import { NextRequest } from 'next/server';

const mercureHubUrl = (process.env.NEXT_MERCURE_HUB_URL?.trim() || '').replace(
  /\/+$/,
  '',
);

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Весь этот файл нужен только чтобы заработало Mercure через localhost
 * Same-origin SSE-прокси к Mercure-хабу (`npm run dev`; в docker nginx матчит
 * /.well-known/mercure раньше и до Next запрос не доходит).
 * next.config rewrites буферизуют/сжимают event-stream; прямой URL даёт CORS.
 *
 * Аутентификацию здесь не изобретаем (FE-02): подписной JWT приходит от клиента
 * query-параметром `authorization` и проверяется самим хабом — прокси лишь
 * перекладывает запрос как есть. Прокси не «повышает» права: у него нет
 * собственного токена, и без валидного JWT хаб ответит 401.
 */
export async function GET(request: NextRequest) {
  if (!mercureHubUrl) {
    return new Response('NEXT_MERCURE_HUB_URL is not configured', { status: 503 });
  }

  const target = `${mercureHubUrl}/.well-known/mercure${request.nextUrl.search}`;

  const headers: Record<string, string> = {
    Accept: 'text/event-stream',
    'Cache-Control': 'no-cache',
  };
  // Переподключение EventSource: без Last-Event-ID хаб не отдаст пропущенные
  // события, и клиент терял всё, что случилось за время обрыва.
  const lastEventId = request.headers.get('last-event-id');
  if (lastEventId) {
    headers['Last-Event-ID'] = lastEventId;
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers,
      cache: 'no-store',
      // Клиент закрыл вкладку — закрываем и подписку к хабу, иначе соединения
      // на хабе копились до его таймаута.
      signal: request.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return new Response(null, { status: 499 });
    }
    return new Response('Mercure hub is unreachable', { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new Response(upstream.statusText, { status: upstream.status });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
