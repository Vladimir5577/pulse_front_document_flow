'use client';

import type { UnknownAction } from '@reduxjs/toolkit';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { useAppDispatch } from '@/redux/hooks';
import type { AnalyticsOverviewPeriod } from '@/types/features/analytics';

export const DEFAULT_OVERVIEW_PERIOD: AnalyticsOverviewPeriod = 'month';

export function parseOverviewPeriod(value: string | null): AnalyticsOverviewPeriod {
  if (value === 'month' || value === 'quarter' || value === 'year') {
    return value;
  }
  return DEFAULT_OVERVIEW_PERIOD;
}

export function useAnalyticsOverviewPeriod(
  setStorePeriod: (period: AnalyticsOverviewPeriod) => UnknownAction,
) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const period = parseOverviewPeriod(searchParams.get('period'));

  useEffect(() => {
    dispatch(setStorePeriod(period));
  }, [dispatch, period, setStorePeriod]);

  const setPeriod = useCallback(
    (next: AnalyticsOverviewPeriod) => {
      const currentQuery = searchParams.toString();
      const params = new URLSearchParams(currentQuery);
      if (next === DEFAULT_OVERVIEW_PERIOD) {
        params.delete('period');
      } else {
        params.set('period', next);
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

  return { period, setPeriod };
}
