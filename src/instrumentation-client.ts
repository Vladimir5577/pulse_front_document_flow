import * as Sentry from '@sentry/nextjs';

import { isSentryHost } from '../sentry.edge.config';

const enabled = isSentryHost(window.location.hostname);

Sentry.init({
  dsn: 'https://818ac948b71c89c69c73d8ea442ba979@o4512049131159552.ingest.us.sentry.io/4512049141579776',
  enabled,
  tracesSampleRate: 0,
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
