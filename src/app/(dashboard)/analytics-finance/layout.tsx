'use client';

import { type ReactNode, useEffect } from 'react';
import { usePathname } from 'next/navigation';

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
  const { dashboardData, loading, error } = useAppSelector((state) => state.analytics);

  useEffect(() => {
    if (!dashboardData && !loading && !error) {
      void dispatch(fetchDashboardData());
    }
  }, [dashboardData, dispatch, error, loading]);

  useEffect(() => {
    if (!dashboardData) {
      return;
    }
    const rootMetricKey = resolveFinanceRootMetricKeyFromPath(pathname);
    if (rootMetricKey) {
      dispatch(setVisualDataCurrentView(rootMetricKey));
    }
  }, [dashboardData, dispatch, pathname]);

  return children;
}
