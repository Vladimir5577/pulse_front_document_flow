'use server';

import * as Sentry from '@sentry/nextjs';

export async function throwSentryServerError() {
  Sentry.logger.info('Sentry example server error');
  throw new Error('This error is raised on the backend called by the example page.');
}
