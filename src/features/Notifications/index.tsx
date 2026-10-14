'use client';

import { Bell } from '@gravity-ui/icons';
import { Chip, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonLink } from '@/components/ButtonLink';
import { Pagination } from '@/components/Pagination';
import { AppAside } from '@/features/AppSidebar/AppAside';
import { TaskView } from '@/features/TaskView';
import { cn, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchNotificationsList,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/redux/notifications/notificationsThunk';
import { setTaskViewActiveTab } from '@/redux/taskView/slices';
import { closeTask, openTask } from '@/redux/tasks/tasksThunk';

import { NotificationReadControl } from './components/NotificationReadControl';
import { safeSameOriginPath } from './utils/notificationUtils';

const PAGE_SEARCH_PARAM = 'page';
const LG_MEDIA = '(min-width: 1024px)';

function parsePage(value: string | null): number {
  const page = Number.parseInt(value ?? '', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

export default function Notifications() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { items, page, pageSize, total, loading, error } = useAppSelector((state) => state.notifications);
  const [readAllProcess, setReadAllProcess] = useState(false);
  const [markReadProcessId, setMarkReadProcessId] = useState<number | null>(null);
  const [isLg, setIsLg] = useState(false);
  const [isReady, setReady] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);

  const pageFromUrl = parsePage(searchParams.get(PAGE_SEARCH_PARAM));

  useEffect(() => {
    const lgQuery = window.matchMedia(LG_MEDIA);
    const sync = () => setIsLg(lgQuery.matches);
    sync();
    setReady(true);
    lgQuery.addEventListener('change', sync);
    return () => lgQuery.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    void dispatch(fetchNotificationsList({ page: pageFromUrl }));
  }, [dispatch, pageFromUrl]);

  useEffect(() => {
    if (selectedCardId == null) {
      dispatch(closeTask());
      return;
    }
    void dispatch(openTask(selectedCardId));
    dispatch(setTaskViewActiveTab('comments'));
  }, [dispatch, selectedCardId]);

  useEffect(
    () => () => {
      dispatch(closeTask());
    },
    [dispatch],
  );

  const syncPageUrl = useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString());
      params.delete('task');
      if (nextPage <= 1) {
        params.delete(PAGE_SEARCH_PARAM);
      } else {
        params.set(PAGE_SEARCH_PARAM, String(nextPage));
      }
      const query = params.toString();
      window.history.pushState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const handleCloseDetail = useCallback(() => setSelectedCardId(null), []);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      syncPageUrl(nextPage);
      void dispatch(fetchNotificationsList({ page: nextPage }));
    },
    [dispatch, syncPageUrl],
  );

  const handleMarkAllAsRead = useCallback(() => {
    setReadAllProcess(true);
    void dispatch(markAllNotificationsAsRead())
      .then(() => {
        syncPageUrl(1);
        void dispatch(fetchNotificationsList({ page: 1 }));
      })
      .finally(() => {
        setReadAllProcess(false);
      });
  }, [dispatch, syncPageUrl]);

  const handleMarkAsRead = useCallback(
    (notificationId: number | null) => {
      if (notificationId == null) {
        return;
      }

      setMarkReadProcessId(notificationId);
      void dispatch(markNotificationAsRead(notificationId)).finally(() => {
        setMarkReadProcessId(null);
      });
    },
    [dispatch],
  );

  const content = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <Bell className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Нет уведомлений</EmptyState.Title>
            <EmptyState.Description>Новые уведомления появятся здесь автоматически.</EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <div className="divide-divider divide-y">
        {items.map((notification) => {
          const href = safeSameOriginPath(notification.link);
          const taskMatch = href ? /\/task-(\d+)/.exec(href) : null;
          const taskId = taskMatch ? Number(taskMatch[1]) : null;
          const isRead = notification.isRead;
          const isSelected = taskId != null && taskId === selectedCardId;

          return (
            <div
              key={notification.id ?? `${notification.createdAt}-${notification.title}`}
              className={cn(
                'flex items-stretch transition-colors hover:bg-default/50',
                isRead && 'opacity-60',
                isSelected && 'bg-default/40',
              )}
            >
              <Link
                href={href ?? '#'}
                className="min-w-0 flex-1 px-4 py-3"
                onClick={(event) => {
                  if (!href) event.preventDefault();
                  handleMarkAsRead(notification.id);
                  if (taskId == null) return;
                  event.preventDefault();
                  setSelectedCardId(taskId);
                }}
              >
                <div className="mb-1 flex items-center justify-between gap-3">
                  <Chip size="sm" variant="secondary">
                    {notification.typeLabel}
                  </Chip>
                  <span className="text-muted text-xs">{formatDateTimeHumanized(notification.createdAt)}</span>
                </div>
                <div className="text-sm font-medium">{notification.title}</div>
                {notification.message ? (
                  <div className="text-muted mt-1 text-sm">{notification.message}</div>
                ) : null}
              </Link>
              {!isRead && notification.id != null ? (
                <NotificationReadControl
                  isPending={markReadProcessId === notification.id}
                  onRead={() => handleMarkAsRead(notification.id)}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    );
  };

  const list = (
    <div className={cn('p-2 md:p-6', selectedCardId != null && 'pr-0 md:pr-0')}>
      <Widget className={cn('w-full', selectedCardId != null && 'rounded-e-none')}>
        <Widget.Header className="flex items-center justify-between gap-3">
          <Widget.Description>Всего: {total}</Widget.Description>
          <ButtonLink
            size="sm"
            className="text-sm"
            onPress={handleMarkAllAsRead}
            isDisabled={readAllProcess || items.length === 0}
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
        </Widget.Header>

        {error ? (
          <div className="text-danger px-4 pb-2 text-sm" role="alert">
            {error}
          </div>
        ) : null}

        <Widget.Content className="p-0">
          {content()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              itemsPerPage={pageSize}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>
    </div>
  );

  if (!isReady) {
    return null;
  }

  if (!isLg && selectedCardId) {
    return (
      <div
        className="bg-background flex h-dvh min-h-0 flex-col overflow-hidden"
        data-fullscreen-detail=""
      >
        <TaskView onClose={handleCloseDetail} />
      </div>
    );
  }

  return (
    <>
      {list}
      {isLg && selectedCardId ? (
        <AppAside>
          <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background">
            <TaskView onClose={handleCloseDetail} />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
