'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { BackLink } from '@/components/BackLink';
import { DEFAULT_OVERVIEW_PERIOD } from '../../hooks/useAnalyticsOverviewPeriod';
import { useAppSelector } from '@/redux/hooks';
import { HeaderPeriodsRange, isHeaderSliderHidden } from './HeaderPeriodsRange';

interface AnalyticsHeaderProps {
  backLinkTitle: string;
}

export default function AnalyticsHeader({ backLinkTitle }: AnalyticsHeaderProps) {
  const pathname = usePathname();
  const hasTitle = Boolean(backLinkTitle.trim());
  const overviewPeriod = useAppSelector((state) => {
    if (pathname.startsWith('/analytics-finance/')) return state.analytics.overviewPeriod;
    if (pathname.startsWith('/analytics-appeals/')) return state.analyticsAppeals.overviewPeriod;
    if (pathname.startsWith('/analytics-employees/')) return state.analyticsEmployees.overviewPeriod;
    if (pathname.startsWith('/analytics-transport/')) return state.analyticsTransport.overviewPeriod;
    if (pathname.startsWith('/analytics-clients-department/')) {
      return state.analyticsClientsDepartment.overviewPeriod;
    }
    return null;
  });

  const { backHref, showBackLink } = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    const segments = normalized === '/' ? [] : normalized.split('/').filter(Boolean);
    const parent =
      segments.length <= 1 ? '/' : '/' + segments.slice(0, -1).join('/');
    const href =
      overviewPeriod && overviewPeriod !== DEFAULT_OVERVIEW_PERIOD
        ? `${parent}?period=${overviewPeriod}`
        : parent;
    return {
      backHref: href,
      showBackLink: segments.length >= 1,
    };
  }, [overviewPeriod, pathname]);

  const hideSlider = isHeaderSliderHidden(pathname);
  const hasVisibleBackLink = showBackLink && hasTitle;

  if (hideSlider && !hasVisibleBackLink) {
    return <HeaderPeriodsRange />;
  }

  return (
    <div
      className="flex flex-col gap-4 md:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 empty:hidden">
        <HeaderPeriodsRange />
      </div>
      {hasVisibleBackLink ? (
        <div className="pt-1 md:pt-5"><BackLink href={backHref} title={backLinkTitle} /></div>
      ) : null}
    </div>
  );
}
