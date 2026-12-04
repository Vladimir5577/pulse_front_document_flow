'use client';

import { Bell } from '@gravity-ui/icons';
import { Dropdown, Spinner, useMediaQuery } from '@heroui/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { AppAside, APP_ASIDE_TASKS_DEFAULT_SIZE, APP_ASIDE_TASKS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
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
import { hasPushSubscription } from '@/features/Notifications/utils/pushUtils';
import { TaskView } from '@/features/TaskView';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchNotificationsLatest,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/redux/notifications/notificationsThunk';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { closeTask, openTask } from '@/redux/tasks/tasksThunk';

import { NotificationReadControl } from './components/NotificationReadControl';

const LG_MEDIA = '(min-width: 1024px)';

function formatNotificationTime(createdAt: string): string {
  const date = new Date(createdAt);
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.floor(diff / 60)} мин. назад`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ч. назад`;

  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function taskIdFromPathname(pathname: string): number | null {
  const match = /\/task-(\d+)$/.exec(pathname);
  if (!match) return null;
  const id = Number(match[1]);
  return id > 0 ? id : null;
}

function projectIdFromPath(path: string): number | null {
  const match = /^\/projects\/(\d+)(?:\/|$)/.exec(path);
  if (!match) return null;
  const id = Number(match[1]);
  return id > 0 ? id : null;
}

export function NotificationsBell() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const routeTaskId = taskIdFromPathname(pathname);
  const currentProjectId = projectIdFromPath(pathname);
  const [getBrowserNotificationsEnabled] = useLocalStorage<boolean>(BROWSER_NOTIFICATIONS_STORAGE_KEY);
  const { latest, unreadCount } = useAppSelector((state) => state.notifications);
  const openCardId = useAppSelector((state) => state.taskView.card.cardId);
  const [isOpen, setIsOpen] = useState(false);
  const [readAllProcess, setReadAllProcess] = useState(false);
  const [markReadProcessId, setMarkReadProcessId] = useState<number | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const isLg = useMediaQuery(LG_MEDIA);
  const hasInitializedSeenIdsRef = useRef(false);

  const handleCloseCard = () => {
    setSelectedCardId(null);
    dispatch(closeTask());
  };

  const openBellCard = (cardId: number) => {
    setSelectedCardId(cardId);
    void dispatch(openTask(cardId));
    dispatch(setTaskViewActiveTab('comments'));
  };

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
      if (!data) return;
      if (data.type === 'notifications-ping') {
        void dispatch(fetchNotificationsLatest());
        return;
      }
      if (data.type !== 'notification-click') return;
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
    <>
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
                  const taskMatch = /\/task-(\d+)/.exec(href);
                  const taskId = taskMatch ? Number(taskMatch[1]) : null;
                  const isMarkReadProcessing = notification.id === markReadProcessId;

                  return (
                    <div
                      key={notification.id ?? notification.createdAt}
                      className={`hover:bg-default flex items-stretch border-b last:border-none ${isMarkReadProcessing ? 'pointer-events-none' : ''}`}
                    >
                      <Link
                        href={href}
                        className="flex min-w-0 flex-1 items-start gap-2 px-3 py-2"
                        onClick={(event) => {
                          setIsOpen(false);
                          handleMarkAsRead(notification.id);
                          if (taskId == null) return;
                          // Задача того же проекта, что открыт сейчас: идём по
                          // ссылке, ProjectView откроет её штатно по URL.
                          if (currentProjectId != null && projectIdFromPath(href) === currentProjectId) {
                            setSelectedCardId(null);
                            return;
                          }
                          event.preventDefault();
                          if (taskId !== routeTaskId) openBellCard(taskId);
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
      {selectedCardId != null && selectedCardId === openCardId && selectedCardId !== routeTaskId ? (
        isLg ? (
          <AppAside widthKey={APP_ASIDE_TASKS_WIDTH_KEY} defaultSize={APP_ASIDE_TASKS_DEFAULT_SIZE}>
            <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
              <TaskView onClose={handleCloseCard} />
            </div>
          </AppAside>
        ) : (
          createPortal(
            // Хедер с backdrop-filter создаёт containing block для position: fixed,
            // поэтому мобильный фуллскрин рендерим порталом в body.
            <div
              className="bg-background fixed inset-0 z-50 flex h-dvh min-h-0 flex-col overflow-hidden overscroll-none"
              data-fullscreen-detail=""
            >
              <TaskView onClose={handleCloseCard} />
            </div>,
            document.body,
          )
        )
      ) : null}
    </>
  );
}
