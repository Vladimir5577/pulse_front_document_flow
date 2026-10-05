export const BROWSER_NOTIFICATIONS_STORAGE_KEY = 'browserNotificationsEnabled';
export const DEFAULT_FAVICON_HREF = '/logo/logo.svg';

const FAVICON_SIZE = 64;

/** Без Mercure поллинг — единственный канал, поэтому частый. */
const POLL_INTERVAL_MS = 60 * 1000;
/** С Mercure поллинг только страховка: пинги могут тихо перестать доходить (401 у публикатора). */
const REALTIME_POLL_INTERVAL_MS = 5 * 60 * 1000;
/**
 * Компьютеры оставляют включёнными на ночь: через столько после открытия страницы
 * поллинг выключается и возвращается только перезагрузкой. Пинги Mercure работают дальше.
 */
export const POLL_LIFETIME_MS = 3 * 60 * 60 * 1000;
const PING_DEBOUNCE_MS = 300;

/** URL подписки на пинги колокольчика; null — realtime выключен, живём на поллинге. */
export function notificationsTopicUrl(hubUrl: string, userId: number | null): URL | null {
  if (!hubUrl || userId == null) {
    return null;
  }
  try {
    const url = new URL(hubUrl);
    url.searchParams.append('topic', `/notifications/user/${userId}`);
    return url;
  } catch {
    return null;
  }
}

/**
 * Держит колокольчик свежим: пинги Mercure плюс редкий поллинг. Возвращает отписку.
 *
 * Пинг пустой — хаб anonymous, содержимое уведомлений через него не ходит, — по
 * нему перечитываем /latest своим JWT. Поллинг живёт POLL_LIFETIME_MS, пинги —
 * пока открыта страница: их ровно столько, сколько уведомлений.
 */
export function startNotificationsFeed(refresh: () => void, topicUrl: URL | null): () => void {
  const source = topicUrl ? new EventSource(topicUrl) : null;
  let pingTimer: number | undefined;
  if (source) {
    let opened = false;
    let fetchedWithoutHub = false;
    // onopen — и первое подключение, и реконнект: истории у хаба нет,
    // пропущенное за обрыв добираем запросом. До open не читаем /latest,
    // иначе на загрузке страницы запрос уходит дважды.
    source.onopen = () => {
      opened = true;
      refresh();
    };
    // Хаб не открылся: колокольчик всё равно должен получить ленту один раз.
    source.onerror = () => {
      if (opened || fetchedWithoutHub) {
        return;
      }
      fetchedWithoutHub = true;
      refresh();
    };
    // Пачка пингов подряд — один запрос.
    source.onmessage = () => {
      window.clearTimeout(pingTimer);
      pingTimer = window.setTimeout(refresh, PING_DEBOUNCE_MS);
    };
  } else {
    refresh();
  }

  // Срок меряем по часам, а не одним setTimeout на 3 часа: таймер во сне
  // компьютера стоит, и после пробуждения поллинг прожил бы лишнее.
  const startedAt = Date.now();
  const pollId = window.setInterval(() => {
    if (Date.now() - startedAt >= POLL_LIFETIME_MS) {
      window.clearInterval(pollId);
      return;
    }
    refresh();
  }, source ? REALTIME_POLL_INTERVAL_MS : POLL_INTERVAL_MS);

  return () => {
    window.clearInterval(pollId);
    window.clearTimeout(pingTimer);
    source?.close();
  };
}

export function unreadCountFaviconHref(label: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = FAVICON_SIZE;
  canvas.height = FAVICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return DEFAULT_FAVICON_HREF;
  }

  ctx.beginPath();
  ctx.arc(FAVICON_SIZE / 2, FAVICON_SIZE / 2, FAVICON_SIZE / 2, 0, Math.PI * 2);
  ctx.fillStyle = '#01AA2C';
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${label.length >= 3 ? 26 : label.length === 2 ? 34 : 42}px system-ui,Segoe UI,sans-serif`;
  ctx.fillText(label, FAVICON_SIZE / 2, FAVICON_SIZE / 2 + 1);

  return canvas.toDataURL('image/png');
}

export function setDocumentFavicon(href: string): void {
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]');
  if (links.length === 0) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.href = href;
    document.head.appendChild(link);
    return;
  }

  for (const link of links) {
    link.href = href;
  }
}

const knownNotificationIds = new Set<number>();

export function isBrowserNotificationsActive(getEnabled: () => boolean | undefined): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted' &&
    getEnabled() === true
  );
}

export function markNotificationIdsAsSeen(ids: Iterable<number | null | undefined>): void {
  for (const id of ids) {
    if (id != null) {
      knownNotificationIds.add(id);
    }
  }
}

export function isPageInactive(): boolean {
  if (typeof document === 'undefined') {
    return true;
  }
  return document.visibilityState === 'hidden' || !document.hasFocus();
}

export function shouldShowBrowserNotification(id: number): boolean {
  if (knownNotificationIds.has(id)) {
    return false;
  }

  knownNotificationIds.add(id);
  return true;
}

const NOTIFICATION_ICON = '/logo/icon-192.png';

export function ensureNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  return navigator.serviceWorker.register('/sw.js').catch(() => null);
}

interface ShowBrowserNotificationParams {
  title: string;
  body?: string | null;
  tag?: string;
  link?: string | null;
  id?: number | null;
  onClick?: () => void;
}

export function showBrowserNotification({
  title,
  body,
  tag,
  link,
  id,
  onClick,
}: ShowBrowserNotificationParams): void {
  const options: NotificationOptions = {
    body: body ?? undefined,
    tag,
    icon: NOTIFICATION_ICON,
    data: { link: link ?? null, id: id ?? null },
  };

  void ensureNotificationWorker()
    .then(async (registration) => {
      if (!registration) {
        showPageNotification(title, options, link, onClick);
        return;
      }
      const ready = await navigator.serviceWorker.ready;
      await ready.showNotification(title, options);
    })
    .catch(() => {
      showPageNotification(title, options, link, onClick);
    });
}

function showPageNotification(
  title: string,
  options: NotificationOptions,
  link?: string | null,
  onClick?: () => void,
): void {
  const browserNotification = new Notification(title, options);
  browserNotification.onclick = () => {
    window.focus();
    onClick?.();
    if (link) {
      window.location.assign(link);
    }
    browserNotification.close();
  };
}
