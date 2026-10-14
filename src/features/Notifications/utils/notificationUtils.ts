import { resolveMercureUrl, subscribeMercure } from '@/lib/mercure';

export const BROWSER_NOTIFICATIONS_STORAGE_KEY = 'browserNotificationsEnabled';
export const DEFAULT_FAVICON_HREF = '/logo/logo.svg';

const FAVICON_SIZE = 64;

const PING_DEBOUNCE_MS = 300;

export function safeSameOriginPath(link: string | null | undefined): string | null {
  if (
    typeof window === 'undefined' ||
    typeof link !== 'string' ||
    !link.startsWith('/') ||
    link.startsWith('//') ||
    link.startsWith('/\\') ||
    /\p{Cc}/u.test(link)
  ) {
    return null;
  }

  try {
    const url = new URL(link, window.location.origin);
    return url.origin === window.location.origin ? link : null;
  } catch {
    return null;
  }
}

/**
 * Держит колокольчик свежим по пингам Mercure. Возвращает отписку.
 *
 * Пинг пустой — содержимое уведомлений через хаб не ходит, по нему перечитываем
 * /latest своим JWT. Без хаба /latest читается один раз.
 */
export function startNotificationsFeed(refresh: () => void, userId: number | null): () => void {
  if (userId == null || !resolveMercureUrl()) {
    refresh();
    return () => {};
  }

  let pingTimer: number | undefined;
  let opened = false;
  let fetchedWithoutHub = false;
  const stop = subscribeMercure(`/notifications/user/${userId}`, {
    // onOpen — и первое подключение, и реконнект: истории у хаба нет.
    // До open не читаем /latest, иначе на загрузке страницы запрос уходит дважды.
    onOpen: () => {
      opened = true;
      refresh();
    },
    onError: () => {
      if (opened || fetchedWithoutHub) return;
      fetchedWithoutHub = true;
      refresh();
    },
    onMessage: () => {
      window.clearTimeout(pingTimer);
      pingTimer = window.setTimeout(refresh, PING_DEBOUNCE_MS);
    },
  });

  return () => {
    window.clearTimeout(pingTimer);
    stop();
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
    const path = safeSameOriginPath(link);
    if (path) {
      window.location.assign(path);
    }
    browserNotification.close();
  };
}
