export const BROWSER_NOTIFICATIONS_STORAGE_KEY = 'browserNotificationsEnabled';
export const DEFAULT_FAVICON_HREF = '/logo/logo.svg';

const FAVICON_SIZE = 64;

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

interface ShowBrowserNotificationParams {
  title: string;
  body?: string | null;
  tag?: string;
  link?: string | null;
  onClick?: () => void;
}

export function showBrowserNotification({
  title,
  body,
  tag,
  link,
  onClick,
}: ShowBrowserNotificationParams): void {
  const browserNotification = new Notification(title, {
    body: body ?? undefined,
    tag,
    icon: '/logo/logo.svg',
  });

  browserNotification.onclick = () => {
    window.focus();
    onClick?.();
    if (link) {
      window.location.assign(link);
    }
    browserNotification.close();
  };
}
