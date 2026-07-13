import { NextRequest } from 'next/server';

const mercureHubUrl = (process.env.NEXT_MERCURE_HUB_URL?.trim() || 'http://31.133.49.124:8077').replace(
  /\/+$/,
  '',
);

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Весь этот файл нужен только чтобы заработало Mercure через localhost
 * Same-origin SSE-прокси к Mercure-хабу.
 * next.config rewrites буферизуют/сжимают event-stream; прямой URL даёт CORS.
 */
export async function GET(request: NextRequest) {
  const target = `${mercureHubUrl}/.well-known/mercure${request.nextUrl.search}`;

  const upstream = await fetch(target, {
    headers: {
      Accept: 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
    cache: 'no-store',
  });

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
