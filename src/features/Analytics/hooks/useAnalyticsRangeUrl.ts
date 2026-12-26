'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';

const MAX_ANALYTICS_LIMIT = 100;

function parseLimit(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) {
    return DEFAULT_ANALYTICS_PERIOD_WEEKS;
  }
  const num = Number(value);
  if (!Number.isSafeInteger(num) || num < 1) {
    return DEFAULT_ANALYTICS_PERIOD_WEEKS;
  }
  return Math.min(num, MAX_ANALYTICS_LIMIT);
}

function parseOffset(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) {
    return 0;
  }
  const num = Number(value);
  return Number.isSafeInteger(num) && num >= 0 ? num : 0;
}

export function useAnalyticsRangeUrl() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const limit = parseLimit(searchParams.get('limit'));
  const offset = parseOffset(searchParams.get('offset'));

  const setRangeInUrl = useCallback(
    (nextLimit: number, nextOffset: number) => {
      const safeLimit = Math.min(Math.max(Math.trunc(nextLimit), 1), MAX_ANALYTICS_LIMIT);
      const safeOffset = Math.max(Math.trunc(nextOffset), 0);

      const currentQuery = searchParams.toString();
      const params = new URLSearchParams(currentQuery);
      params.set('limit', String(safeLimit));
      if (safeOffset > 0) {
        params.set('offset', String(safeOffset));
      } else {
        params.delete('offset');
      }

      const nextQuery = params.toString();
      if (nextQuery === currentQuery) {
        return;
      }
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      // Не router.replace: только query, без RSC-запроса маршрута.
      window.history.replaceState(null, '', nextUrl);
    },
    [pathname, searchParams],
  );

  return { limit, offset, setRangeInUrl };
}
