import { NextResponse } from 'next/server';

/**
 * Dev-прокси к Station Agent.
 *
 * Браузер не должен знать станционный токен, поэтому команды эмулятора идут
 * через сервер. В production этот маршрут нужно заменить на авторизованный
 * прокси с проверкой прав пользователя.
 */
const AGENT_URL = (process.env.WEIGHING_AGENT_URL ?? 'http://127.0.0.1:8095').replace(/\/+$/, '');
const AGENT_TOKEN = process.env.WEIGHING_AGENT_TOKEN ?? 'dev-token';
const ENABLED = process.env.WEIGHING_AGENT_PROXY_ENABLED === '1';

async function proxy(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  if (!ENABLED) {
    return NextResponse.json({ error: 'agent proxy disabled' }, { status: 404 });
  }

  const { path } = await context.params;
  const target = `${AGENT_URL}/${path.map(encodeURIComponent).join('/')}`;
  const method = request.method;

  try {
    const response = await fetch(target, {
      method,
      headers: {
        'Content-Type': request.headers.get('content-type') ?? 'application/json',
        'X-Station-Token': AGENT_TOKEN,
      },
      body: method === 'GET' || method === 'HEAD' ? undefined : await request.text(),
      cache: 'no-store',
    });

    const text = await response.text();
    return new NextResponse(text, {
      status: response.status,
      headers: {
        'Content-Type': response.headers.get('content-type') ?? 'application/json',
      },
    });
  } catch {
    return NextResponse.json({ error: 'agent unavailable' }, { status: 503 });
  }
}

export { proxy as GET, proxy as POST };
