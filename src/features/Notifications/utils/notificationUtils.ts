export const BROWSER_NOTIFICATIONS_STORAGE_KEY = 'browserNotificationsEnabled';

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
