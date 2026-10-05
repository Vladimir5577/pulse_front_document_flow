'use client';

import { Switch } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { BROWSER_NOTIFICATIONS_STORAGE_KEY } from '@/features/Notifications/utils/notificationUtils';
import { disablePushSubscription, enablePushSubscription } from '@/features/Notifications/utils/pushUtils';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useAppSelector } from '@/redux/hooks';

function isBrowserNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (!isBrowserNotificationsSupported()) {
    return 'denied';
  }

  if (Notification.permission === 'granted') {
    return 'granted';
  }

  if (Notification.permission === 'denied') {
    return 'denied';
  }

  return Notification.requestPermission();
}

export function BrowserNotificationsToggle() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [getEnabled, setEnabled, removeEnabled] = useLocalStorage<boolean>(
    BROWSER_NOTIFICATIONS_STORAGE_KEY,
  );
  const [mounted, setMounted] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [isUnsupported, setIsUnsupported] = useState(false);

  useEffect(() => {
    setMounted(true);

    if (!isBrowserNotificationsSupported()) {
      setIsUnsupported(true);
      return;
    }

    const permission = Notification.permission;
    setIsBlocked(permission === 'denied');
    setIsEnabled(permission === 'granted' && getEnabled() === true);
  }, [getEnabled]);

  const handleChange = async (nextEnabled: boolean) => {
    if (!isBrowserNotificationsSupported()) {
      return;
    }

    if (!nextEnabled) {
      setIsEnabled(false);
      removeEnabled();
      void disablePushSubscription(accessToken).catch(() => undefined);
      return;
    }

    const permission = await requestBrowserNotificationPermission();

    if (permission === 'granted') {
      setIsEnabled(true);
      setIsBlocked(false);
      setEnabled(true);
      try {
        const subscribed = await enablePushSubscription(accessToken);
        if (!subscribed) {
          toast.error('Уведомления при закрытом браузере недоступны', {
            description: 'Пока портал открыт, они продолжат приходить.',
          });
        }
      } catch {
        toast.error('Не удалось включить уведомления при закрытом браузере', {
          description: 'Пока портал открыт, они продолжат приходить.',
        });
      }
      return;
    }

    setIsEnabled(false);
    setIsBlocked(permission === 'denied');
    removeEnabled();

    toast.error('Уведомления браузера недоступны', {
      description:
        permission === 'denied'
          ? 'Разрешите уведомления в настройках браузера для этого сайта.'
          : 'Браузер не выдал разрешение на показ уведомлений.',
    });
  };

  if (!mounted) {
    return <div className="ml-auto h-6 w-11 rounded-full bg-default/40" />;
  }

  if (isUnsupported) {
    return <span className="text-muted text-sm">Не поддерживается</span>;
  }

  return (
    <Switch
      aria-label="Уведомления браузера"
      isDisabled={isBlocked}
      isSelected={isEnabled}
      onChange={(nextEnabled) => {
        void handleChange(nextEnabled);
      }}
    >
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}
