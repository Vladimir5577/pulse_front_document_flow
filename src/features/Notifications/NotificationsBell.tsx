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
  setDocumentFavicon,
  shouldShowBrowserNotification,
  showBrowserNotification,
  unreadCountFaviconHref,
} from '@/features/Notifications/utils/notificationUtils';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchNotificationsLatest,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/redux/notifications/notificationsThunk';

const POLL_INTERVAL_MS = 60 * 1000;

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
  const { latest, unreadCount, latestLoading } = useAppSelector((state) => state.notifications);
  const [isOpen, setIsOpen] = useState(false);
  const [readAllProcess, setReadAllProcess] = useState(false);
  const [markReadProcessId, setMarkReadProcessId] = useState<number | null>(null);
  const hasInitializedSeenIdsRef = useRef(false);

  useEffect(() => {
    // Базу «уже видели» ставим по факту первого УДАЧНОГО ответа, а не на первом
    // рендере: тогда latest ещё пуст, отметка уходила в пустоту, и первые же 20
    // уже существующих уведомлений уезжали в браузерные пуши как новые.
    // Если первый запрос упал, базу поставит следующий опрос.
    const poll = () => {
      void dispatch(fetchNotificationsLatest())
        .then((data) => {
          // Ошибку thunk не пробрасывает, а возвращает undefined — базу ставим
          // только по настоящему ответу, иначе следующий опрос сочтёт всё новым.
          if (!data || hasInitializedSeenIdsRef.current) return;
          markNotificationIdsAsSeen(data.notifications.map((notification) => notification.id));
          hasInitializedSeenIdsRef.current = true;
        })
        .catch(() => {
          // apiFetch здесь с isCustomErrorHandler: ошибка уже лежит в state
        });
    };

    poll();
    const intervalId = window.setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [dispatch]);

  useEffect(() => {
    // До первого ответа базы ещё нет — показывать нечего и отмечать нечего.
    if (!hasInitializedSeenIdsRef.current) {
      return;
    }

    if (!isBrowserNotificationsActive(getBrowserNotificationsEnabled)) {
      markNotificationIdsAsSeen(latest.map((notification) => notification.id));
      return;
    }

    for (const notification of latest) {
      const notificationId = notification.id;
      if (notificationId == null || !shouldShowBrowserNotification(notificationId)) {
        continue;
      }

      if (!isPageInactive()) {
        continue;
      }

      showBrowserNotification({
        title: notification.title,
        body: notification.message,
        tag: String(notificationId),
        link: notification.link,
        onClick: () => {
          void dispatch(markNotificationAsRead(notificationId))
            .then(() => dispatch(fetchNotificationsLatest()));
        },
      });
    }
  }, [dispatch, getBrowserNotificationsEnabled, latest]);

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
      .then(() => dispatch(fetchNotificationsLatest()))
      .catch(() => {
        // Без catch отказ уходил в unhandledrejection: .finally() rejection не гасит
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
      .then(() => dispatch(fetchNotificationsLatest()))
      .catch(() => {
        // apiFetch уже показал тост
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
                  <Link
                    key={notification.id ?? notification.createdAt}
                    href={href}
                    className={`hover:bg-default flex items-start gap-2 border-b last:border-none px-3 py-2 ${isMarkReadProcessing ? 'pointer-events-none' : ''}`}
                    onClick={() => {
                      setIsOpen(false);
                      handleMarkAsRead(notification.id);
                    }}
                  >
                    <span className="mt-1 inline-block size-2 shrink-0 rounded-full bg-accent" />
                    <div className="min-w-0 flex-1">
                      <div title={notification.title}
                        className="line-clamp-2 text-sm font-medium">{notification.title}</div>
                      <div className="text-muted text-xs">{formatNotificationTime(notification.createdAt)}</div>
                    </div>
                    {isMarkReadProcessing ? <Spinner size="sm" color="accent" className="ms-auto mt-1 shrink-0" /> : null}
                  </Link>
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
