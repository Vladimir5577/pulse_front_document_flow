import * as Sentry from '@sentry/nextjs';

import { sentryBeforeSend } from './sentry.edge.config';

Sentry.init({
  dsn: 'https://818ac948b71c89c69c73d8ea442ba979@o4512049131159552.ingest.us.sentry.io/4512049141579776',
  tracesSampleRate: 0,
  beforeSend: sentryBeforeSend,
  beforeSendTransaction: sentryBeforeSend,
});
