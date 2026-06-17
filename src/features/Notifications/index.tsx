'use client';

import { Bell } from '@gravity-ui/icons';
import { Chip, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { ButtonLink } from '@/components/ButtonLink';
import { Pagination } from '@/components/Pagination';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  fetchNotificationsList,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/redux/notifications/notificationsThunk';

export default function Notifications() {
  const dispatch = useAppDispatch();
  const { items, page, pageSize, total, loading, error } = useAppSelector((state) => state.notifications);
  const [readAllProcess, setReadAllProcess] = useState(false);

  useEffect(() => {
    void dispatch(fetchNotificationsList());
  }, [dispatch]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchNotificationsList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleMarkAllAsRead = useCallback(() => {
    setReadAllProcess(true);
    void dispatch(markAllNotificationsAsRead())
      .then(() => {
        void dispatch(fetchNotificationsList({ page: 1 }));
      })
      .finally(() => {
        setReadAllProcess(false);
      });
  }, [dispatch]);

  const handleNotificationClick = useCallback(
    (notificationId: number | null) => {
      if (notificationId == null) {
        return;
      }

      void dispatch(markNotificationAsRead(notificationId));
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
          const href = notification.link || '#';
          const isRead = notification.isRead;

          return (
            <Link
              key={notification.id ?? `${notification.createdAt}-${notification.title}`}
              href={href}
              className={`block px-4 py-3 transition-colors hover:bg-default/50 ${isRead ? 'opacity-60' : ''}`}
              onClick={() => handleNotificationClick(notification.id)}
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
          );
        })}
      </div>
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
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
}
