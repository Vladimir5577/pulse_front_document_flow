'use client';

import { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { HeaderPeriodsRange } from './HeaderPeriodsRange';
import { BackLink } from '@/components/BackLink';

interface AnalyticsHeaderProps {
  backLinkTitle: string;
}

export default function AnalyticsHeader({ backLinkTitle }: AnalyticsHeaderProps) {
  const pathname = usePathname();
  const hasTitle = Boolean(backLinkTitle.trim());

  const { backHref, showBackLink } = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/';
    const segments = normalized === '/' ? [] : normalized.split('/').filter(Boolean);
    const parent =
      segments.length <= 1 ? '/' : '/' + segments.slice(0, -1).join('/');
    return {
      backHref: parent,
      showBackLink: segments.length >= 1,
    };
  }, [pathname]);

  return (
    <div
      className="flex flex-col gap-4 md:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 empty:hidden">
        <HeaderPeriodsRange />
      </div>
      {showBackLink && hasTitle ? (
        <div className="pt-1 md:pt-5"><BackLink href={backHref} title={backLinkTitle} /></div>
      ) : null}
    </div>
  );
}
