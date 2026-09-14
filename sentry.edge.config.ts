import * as Sentry from '@sentry/nextjs';

export const SENTRY_HOST = 'pulse.dnrtko.ru';

export function isSentryHost(host?: string | null): boolean {
  return false; //(host ?? '').split(':')[0].toLowerCase() === SENTRY_HOST;
}

export function sentryBeforeSend<
  T extends { request?: { url?: string; headers?: Record<string, string> } },
>(event: T): T | null {
  if (typeof window !== 'undefined' && isSentryHost(window.location.hostname)) {
    return event;
  }
  const headers = event.request?.headers;
  if (isSentryHost(headers?.host ?? headers?.Host)) {
    return event;
  }
  const url = event.request?.url;
  if (url) {
    try {
      if (isSentryHost(new URL(url).hostname)) {
        return event;
      }
    } catch {
      // relative or invalid URL
    }
  }
  return null;
}

if (process.env.NEXT_RUNTIME === 'edge') {
  Sentry.init({
    dsn: 'https://818ac948b71c89c69c73d8ea442ba979@o4512049131159552.ingest.us.sentry.io/4512049141579776',
    tracesSampleRate: 0,
    beforeSend: sentryBeforeSend,
    beforeSendTransaction: sentryBeforeSend,
  });
}
