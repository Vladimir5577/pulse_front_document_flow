'use client';

import { useEffect, type ReactNode } from 'react';

import { resolveMercureUrl } from '@/features/Projects/utils/mercureUrl';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchNotificationsLatest } from '@/redux/notifications/notificationsThunk';

import {
  BROWSER_NOTIFICATIONS_STORAGE_KEY,
  isBrowserNotificationsActive,
  notificationsTopicUrl,
  startNotificationsFeed,
} from './utils/notificationUtils';
import { enablePushSubscription } from './utils/pushUtils';

/** Одна подписка Mercure и один запрос ключа push на всё приложение. Шапка только читает Redux. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [getBrowserNotificationsEnabled] = useLocalStorage<boolean>(BROWSER_NOTIFICATIONS_STORAGE_KEY);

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

  return children;
}
