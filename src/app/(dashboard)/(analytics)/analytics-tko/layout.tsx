'use client';

import { type ReactNode, Suspense, useMemo } from 'react';
import { usePathname } from 'next/navigation';

import { BackLink } from '@/components/BackLink';
import {
  isTkoKpiDetailPath,
  TKO_SUMMARY_MAX_LIMIT,
} from '@/features/Analytics/AnalyticsTko/utils/parseTkoMetricKey';
import AnalyticsHeader from '@/features/Analytics/components/AnalyticsHeader';
import { useAnalyticsDashboard } from '@/features/Analytics/hooks/useAnalyticsDashboard';
import { useAnalyticsRangeUrl } from '@/features/Analytics/hooks/useAnalyticsRangeUrl';
import { clearTkoDashboardData } from '@/redux/analyticsTko/analyticsTkoSlice';
import { fetchDashboardData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppSelector } from '@/redux/hooks';

export default function AnalyticsTkoLayout({ children }: { children: ReactNode }) {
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

  useAnalyticsDashboard(
    fetchDashboardData,
    clearTkoDashboardData,
    { limit: activeLimit, offset: activeOffset },
  );

  return (
    <>
      {hideHeader ? (
        <div className="p-2 pt-1 md:px-6 md:pt-5 print:hidden">
          <BackLink href={backHref} title={backLinkTitle} />
        </div>
      ) : (
        <AnalyticsHeader backLinkTitle={backLinkTitle} />
      )}
      <div className="p-2 md:p-6">
        <Suspense fallback={null}>{children}</Suspense>
      </div>
    </>
  );
}
