'use client';

import { type ReactNode, useEffect, useLayoutEffect, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { BackLink } from '@/components/BackLink';
import {
  isTkoKpiDetailPath,
  TKO_SUMMARY_MAX_LIMIT,
} from '@/features/Analytics/AnalyticsTko/utils/parseTkoMetricKey';
import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearTkoDashboardData } from '@/redux/analyticsTko/analyticsTkoSlice';
import { fetchDashboardData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

export default function AnalyticsTkoLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const { limit, offset } = useAppSelector((state) => state.analyticsFilters);
  const { limit: urlLimit, offset: urlOffset } = useAnalyticsRangeUrl();

  const normalizedPathname = useMemo(() => pathname.replace(/\/+$/, '') || '/', [pathname]);
  const isKpiDetailPage = useMemo(
    () => isTkoKpiDetailPath(normalizedPathname),
    [normalizedPathname],
  );

  const backLinkTitle = useMemo(() => {
    return normalizedPathname === '/analytics-tko' ? '' : 'Аналитика ТКО';
  }, [normalizedPathname]);

  const hideHeader = normalizedPathname === '/analytics-tko/week-details';

  const backHref = useMemo(() => {
    const segments = normalizedPathname === '/' ? [] : normalizedPathname.split('/').filter(Boolean);
    return segments.length <= 1 ? '/' : '/' + segments.slice(0, -1).join('/');
  }, [normalizedPathname]);

  const activeLimit = Math.min(isKpiDetailPage ? urlLimit : limit, TKO_SUMMARY_MAX_LIMIT);
  const activeOffset = isKpiDetailPage ? urlOffset : offset;

  useLayoutEffect(() => {
    if (!isKpiDetailPage) {
      return;
    }
    dispatch(clearTkoDashboardData());
    return () => {
      dispatch(clearTkoDashboardData());
    };
  }, [dispatch, isKpiDetailPage, normalizedPathname]);

  useEffect(() => {
    void dispatch(
      fetchDashboardData({
        limit: activeLimit,
        offset: activeOffset,
      }),
    );
  }, [dispatch, activeLimit, activeOffset, normalizedPathname]);

  return (
    <>
      {hideHeader ? (
        <div className="p-2 pt-1 md:px-6 md:pt-5 print:hidden">
          <BackLink href={backHref} title={backLinkTitle} />
        </div>
      ) : (
        <AnalyticsHeader backLinkTitle={backLinkTitle} />
      )}
      <div className="p-2 md:p-6">{children}</div>
    </>
  );
}
