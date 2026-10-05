'use client';

import { Bell } from '@gravity-ui/icons';
import { Dropdown, Spinner } from '@heroui/react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import {
  BROWSER_NOTIFICATIONS_STORAGE_KEY,
  DEFAULT_FAVICON_HREF,
  isBrowserNotificationsActive,
  isPageInactive,
  markNotificationIdsAsSeen,
  notificationsTopicUrl,
  setDocumentFavicon,
  shouldShowBrowserNotification,
  showBrowserNotification,
  startNotificationsFeed,
  unreadCountFaviconHref,
} from '@/features/Notifications/utils/notificationUtils';
import { enablePushSubscription, hasPushSubscription } from '@/features/Notifications/utils/pushUtils';
import { resolveMercureUrl } from '@/features/Projects/utils/mercureUrl';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchNotificationsLatest,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/redux/notifications/notificationsThunk';

import { NotificationReadControl } from './components/NotificationReadControl';

function formatNotificationTime(createdAt: string): string {
  const date = new Date(createdAt);
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин. назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч. назад`;

  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function NotificationsBell() {
  const dispatch = useAppDispatch();
  const [getBrowserNotificationsEnabled] = useLocalStorage<boolean>(BROWSER_NOTIFICATIONS_STORAGE_KEY);
  const { latest, unreadCount } = useAppSelector((state) => state.notifications);
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [isOpen, setIsOpen] = useState(false);
  const [readAllProcess, setReadAllProcess] = useState(false);
  const [markReadProcessId, setMarkReadProcessId] = useState<number | null>(null);
  const hasInitializedSeenIdsRef = useRef(false);

  useEffect(
    () => startNotificationsFeed(
      () => void dispatch(fetchNotificationsLatest()),
      notificationsTopicUrl(resolveMercureUrl(), userId),
    ),
    [dispatch, userId],
  );

  useEffect(() => {
    if (!isBrowserNotificationsActive(getBrowserNotificationsEnabled)) return;
    void enablePushSubscription(accessToken).catch(() => undefined);
  }, [accessToken, getBrowserNotificationsEnabled]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      if (!hasInitializedSeenIdsRef.current) {
        markNotificationIdsAsSeen(latest.map((notification) => notification.id));
        hasInitializedSeenIdsRef.current = true;
        return;
      }

      if (!isBrowserNotificationsActive(getBrowserNotificationsEnabled)) {
        markNotificationIdsAsSeen(latest.map((notification) => notification.id));
        return;
      }

      const pushOn = await hasPushSubscription();
      if (cancelled) return;

      for (const notification of latest) {
        const notificationId = notification.id;
        if (notificationId == null || !shouldShowBrowserNotification(notificationId)) {
          continue;
        }

        if (!isPageInactive() || pushOn) {
          continue;
        }

        showBrowserNotification({
          title: notification.title,
          body: notification.message,
          tag: String(notificationId),
          link: notification.link,
          id: notificationId,
          onClick: () => {
            void dispatch(markNotificationAsRead(notificationId))
              .then(() => dispatch(fetchNotificationsLatest()));
          },
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dispatch, getBrowserNotificationsEnabled, latest]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent<{ type?: string; id?: number | null; link?: string | null }>) => {
      const data = event.data;
      if (!data || data.type !== 'notification-click') return;
      if (data.id != null) {
        void dispatch(markNotificationAsRead(data.id)).then(() => dispatch(fetchNotificationsLatest()));
      }
      if (data.link) window.location.assign(data.link);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [dispatch]);

  const badgeText = useMemo(() => {
    if (unreadCount <= 0) {
      return null;
    }

    return unreadCount >= 100 ? '99+' : String(unreadCount);
  }, [unreadCount]);

  useEffect(() => {
    const baseTitle = 'Корпоративный портал';
    if (!badgeText) {
      document.title = baseTitle;
      setDocumentFavicon(DEFAULT_FAVICON_HREF);
      return;
    }

    const badgeHref = unreadCountFaviconHref(badgeText);
    const unreadTitle = `${badgeText} уведомлений`;
    let showBadge = true;
    const apply = () => {
      document.title = showBadge ? unreadTitle : baseTitle;
      setDocumentFavicon(showBadge ? badgeHref : DEFAULT_FAVICON_HREF);
    };
    apply();
    const kickId = window.setTimeout(apply, 50);

    const intervalId = window.setInterval(() => {
      showBadge = !showBadge;
      apply();
    }, 2000);

    return () => {
      window.clearTimeout(kickId);
      window.clearInterval(intervalId);
      document.title = baseTitle;
      setDocumentFavicon(DEFAULT_FAVICON_HREF);
    };
  }, [badgeText]);

  const handleMarkAllAsRead = () => {
    setReadAllProcess(true);
    void dispatch(markAllNotificationsAsRead())
      .then(() => {
        void dispatch(fetchNotificationsLatest());
      })
      .finally(() => {
        setReadAllProcess(false);
      });
  };

  const handleMarkAsRead = (notificationId: number | null) => {
    if (notificationId == null) {
      return;
    }

    setMarkReadProcessId(notificationId);
    void dispatch(markNotificationAsRead(notificationId))
      .then(() => {
        void dispatch(fetchNotificationsLatest());
      })
      .finally(() => {
        setMarkReadProcessId(null);
      });
  };

  return (
    <Dropdown isOpen={isOpen} onOpenChange={setIsOpen}>
      <ButtonIcon
        label="Уведомления"
        size="sm"
        variant="tertiary"
        className="relative"
      >
        <Bell className="size-4" />
        {badgeText ? (
          <span className="absolute -right-1 -top-1 rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
            {badgeText}
          </span>
        ) : null}
      </ButtonIcon>

      <Dropdown.Popover className="
        !min-w-0 w-[calc(100dvw-2rem)] max-w-none shadow-sm
        rounded-xl p-2 border-none outline-none ring-0 focus:outline-none focus-visible:outline-none
        sm:w-[400px] sm:min-w-[400px] sm:max-w-[400px]
        overflow-hidden
      ">
        <div className="w-full overflow-hidden border-0 outline-none ring-0 p-0">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <h6 className="text-sm font-semibold">Уведомления</h6>
            <ButtonLink
              size="sm"
              className="text-xs"
              onPress={handleMarkAllAsRead}
              isDisabled={readAllProcess || unreadCount === 0}
            >
              {readAllProcess ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" color="accent" />
                  <span>Прочитать все</span>
                </span>
              ) : (
                'Прочитать все'
              )}
            </ButtonLink>
          </div>

          <div className="max-h-[60dvh] overflow-y-auto sm:max-h-[70dvh]">
            {latest.length === 0 ? (
              <div className="text-muted px-3 py-4 text-center text-sm">Нет уведомлений</div>
            ) : (
              latest.map((notification) => {
                const href = notification.link || '#';
                const isMarkReadProcessing = notification.id === markReadProcessId;

                return (
                  <div
                    key={notification.id ?? notification.createdAt}
                    className={`hover:bg-default flex items-stretch border-b last:border-none ${isMarkReadProcessing ? 'pointer-events-none' : ''}`}
                  >
                    <Link
                      href={href}
                      className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2"
                      onClick={() => {
                        setIsOpen(false);
                        handleMarkAsRead(notification.id);
                      }}
                    >
                      <span className="mt-1 inline-block size-2 shrink-0 rounded-full bg-accent" />
                      <div className="min-w-0 flex-1">
                        <div title={notification.title}
                          className="line-clamp-3 text-sm">{notification.title}</div>
                        <div className="text-muted text-xs">{formatNotificationTime(notification.createdAt)}</div>
                      </div>
                    </Link>
                    {notification.id != null ? (
                      <NotificationReadControl
                        isPending={isMarkReadProcessing}
                        onRead={() => handleMarkAsRead(notification.id)}
                      />
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t py-2 text-center">
            <Link
              href="/notifications"
              className="text-accent text-sm underline-offset-2 hover:underline"
              onClick={() => setIsOpen(false)}
            >
              Все уведомления
            </Link>
          </div>
        </div>
      </Dropdown.Popover>
    </Dropdown>
  );
}
