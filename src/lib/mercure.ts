/**
 * Подписка на Mercure. Хаб anonymous: JWT для чтения не нужен, EventSource
 * заголовки слать не умеет, поэтому нужен публичный URL из NEXT_PUBLIC_MERCURE_URL.
 * Пустая строка — realtime выключен.
 */
const MERCURE_HUB_PATH = '/.well-known/mercure';

export function resolveMercureUrl(): string {
  const raw = process.env.NEXT_PUBLIC_MERCURE_URL;
  const normalized = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  if (!normalized || normalized === 'undefined' || normalized === 'null') {
    return '';
  }
  if (normalized.endsWith(MERCURE_HUB_PATH)) {
    return normalized;
  }
  return `${normalized}${MERCURE_HUB_PATH}`;
}

interface MercureSubscription {
  onMessage: (data: string) => void;
  onOpen?: () => void;
  onError?: () => void;
}

/** Открывает EventSource на топик. Пустой URL хаба — пустая отписка, соединение не создаётся. */
export function subscribeMercure(topic: string, subscription: MercureSubscription): () => void {
  const hubUrl = resolveMercureUrl();
  if (!hubUrl || !topic) {
    console.log('[mercure] подписка выключена', topic || '(пустой топик)');
    return () => {};
  }

  let url: URL;
  try {
    url = new URL(hubUrl);
  } catch {
    return () => {};
  }
  url.searchParams.append('topic', topic);

  let source: EventSource | null = null;
  let stopped = false;
  let retryTimer: number | undefined;
  let retryMs = 1000;

  const open = () => {
    if (stopped) return;
    window.clearTimeout(retryTimer);
    const previous = source;
    source = null;
    previous?.close();

    const next = new EventSource(url);
    source = next;
    console.log('[mercure] подключение', topic);
    next.onmessage = (event: MessageEvent<string>) => {
      console.log('[mercure] сообщение', topic, event.data);
      subscription.onMessage(event.data);
    };
    next.onopen = () => {
      retryMs = 1000;
      console.log('[mercure] открыто', topic);
      subscription.onOpen?.();
    };
    next.onerror = () => {
      if (stopped || source !== next) return;
      console.log('[mercure] ошибка', topic, next.readyState);
      subscription.onError?.();
      // 0 — браузер переподключит сам. 2 — соединение закрыто и само уже не встанет.
      if (next.readyState !== EventSource.CLOSED) return;
      retryTimer = window.setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, 30_000);
    };
  };

  open();
  // claim() нового service worker рвёт уже открытый EventSource.
  const onControllerChange = () => open();
  navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange);
  return () => {
    stopped = true;
    window.clearTimeout(retryTimer);
    navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
    const previous = source;
    source = null;
    previous?.close();
  };
}
