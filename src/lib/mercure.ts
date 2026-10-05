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
  const open = () => {
    source?.close();
    source = new EventSource(url);
    source.onmessage = (event: MessageEvent<string>) => subscription.onMessage(event.data);
    if (subscription.onOpen) source.onopen = () => subscription.onOpen?.();
    if (subscription.onError) source.onerror = () => subscription.onError?.();
  };

  open();
  // claim() нового service worker рвёт уже открытый EventSource.
  const onControllerChange = () => open();
  navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange);
  return () => {
    navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
    source?.close();
    source = null;
  };
}
