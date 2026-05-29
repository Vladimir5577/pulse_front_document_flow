'use client';

import { type ReactNode, useEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import AnalyticsHeader from '@/features/AnalyticsHeader';
import { setVisualDataCurrentView } from '@/redux/analytics/analyticsSlice';
import { fetchDashboardData } from '@/redux/analytics/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import {
  type FinanceRootMetricKeyValue,
  FinanceRootMetricKey
} from '@/types/features/analytics';

/** Маппинг URL финансовой аналитики → корневая метрика API. */
export function resolveFinanceRootMetricKeyFromPath(pathname: string): FinanceRootMetricKeyValue | null {
  if (pathname.includes('/analytics-finance/debit')) return FinanceRootMetricKey.Debit;
  if (pathname.includes('/analytics-finance/credit')) return FinanceRootMetricKey.Credit;
  if (pathname.includes('/analytics-finance/leftovers')) return FinanceRootMetricKey.Cash;
  return null;
}

export default function AnalyticsLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { dashboardData } = useAppSelector((state) => state.analytics);
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);
  const filtersReady = limit !== -1 && offset !== -1;

  const backLinkTitle = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    return normalized === '/analytics-finance' ? '' : 'Аналитика';
  }, [pathname]);

  useEffect(() => {
    if (!filtersReady) {
      return;
    }

    void dispatch(fetchDashboardData({ limit, offset }));
  }, [dispatch, filtersReady, limit, offset]);

  useEffect(() => {
    if (!dashboardData) {
      return;
    }
    const rootMetricKey = resolveFinanceRootMetricKeyFromPath(pathname);
    if (rootMetricKey) {
      dispatch(setVisualDataCurrentView(rootMetricKey));
    }
  }, [dashboardData, dispatch, pathname]);

  return (
    <>
      <AnalyticsHeader backLinkTitle={backLinkTitle} />
      {children}
    </>
  );
}
