import { apiFetch } from '@/lib/api';

import { BROWSER_NOTIFICATIONS_STORAGE_KEY, ensureNotificationWorker } from './notificationUtils';

const PUSH_PUBLIC_KEY_STORAGE = 'pushPublicKey';

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'status' in error && (error as { status: number }).status === 404;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function pushRegistration(): Promise<ServiceWorkerRegistration | null> {
  const registration = await ensureNotificationWorker();
  if (!registration || !('pushManager' in registration)) return null;
  return navigator.serviceWorker.ready;
}

export async function hasPushSubscription(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return subscription != null;
}

/** Сохраняет подписку браузера на сервере. false — push не настроен, страничные уведомления остаются. */
export async function enablePushSubscription(accessToken: string | null): Promise<boolean> {
  if (!accessToken) return false;
  const registration = await pushRegistration();
  if (!registration) return false;

  let keyResponse: { publicKey?: string };
  try {
    keyResponse = await apiFetch<{ publicKey?: string }>('/spa/api/notifications/push/public-key', {
      method: 'GET',
      credentials: 'include',
      isCustomErrorHandler: true,
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
  const publicKey = keyResponse.publicKey?.trim();
  if (!publicKey) return false;

  let subscription = await registration.pushManager.getSubscription();
  const previousKey = localStorage.getItem(PUSH_PUBLIC_KEY_STORAGE);
  if (subscription && previousKey && previousKey !== publicKey) {
    await subscription.unsubscribe();
    subscription = null;
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  const json = subscription.toJSON();
  if (localStorage.getItem(BROWSER_NOTIFICATIONS_STORAGE_KEY) !== 'true') {
    await subscription.unsubscribe();
    return false;
  }
  await apiFetch('/spa/api/notifications/push', {
    method: 'PUT',
    credentials: 'include',
    isCustomErrorHandler: true,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      endpoint: json.endpoint,
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    }),
  });
  localStorage.setItem(PUSH_PUBLIC_KEY_STORAGE, publicKey);
  return true;
}

export async function disablePushSubscription(accessToken: string | null): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  const endpoint = subscription?.endpoint;
  if (subscription) await subscription.unsubscribe();
  localStorage.removeItem(PUSH_PUBLIC_KEY_STORAGE);
  if (!endpoint || !accessToken) return;
  await apiFetch('/spa/api/notifications/push', {
    method: 'DELETE',
    credentials: 'include',
    isCustomErrorHandler: true,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ endpoint }),
  });
}
