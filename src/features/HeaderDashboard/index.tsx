'use client';

import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { HeaderBranchesDropdown } from './HeaderBranchesDropdown';
import { useSidebar } from '@heroui-pro/react/sidebar';
import { BackLink } from '@/components/BackLink';
import RangeSlider from '@/components/RangeSlider';

interface HeaderDashboardProps {
  backLinkTitle: string;
}

/** Временные параметры слайдера периода на страницах аналитики. */
const ANALYTICS_RANGE_SLIDER_MOCK = {
  labelsMap: [
    { value: 1, label: 'Январь' },
    { value: 2, label: 'Февраль' },
    { value: 3, label: 'Март' },
    { value: 4, label: 'Апрель' },
    { value: 5, label: 'Май' },
    { value: 6, label: 'Июнь' },
    { value: 7, label: 'Июль' },
    { value: 8, label: 'Август' },
    { value: 9, label: 'Сентябрь' },
    { value: 10, label: 'Октябрь' },
    { value: 11, label: 'Ноябрь' },
    { value: 12, label: 'Декабрь' },
  ],
  defaultRange: [9, 12] as [number, number],
};

export default function HeaderDashboard({ backLinkTitle }: HeaderDashboardProps) {
  const pathname = usePathname();
  const hasTitle = Boolean(backLinkTitle.trim());

  const showAnalyticsControls = pathname.startsWith('/analytics');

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
    <div className="sticky top-0 z-10 flex items-center gap-4 bg-sidebar/85 p-2 md:px-6 backdrop-blur-lg supports-[backdrop-filter]:bg-sidebar/70">
      {showBackLink && hasTitle ? (
        <BackLink href={backHref} title={backLinkTitle}/>
      ) : hasTitle ? (
        <span className="text-sidebar-foreground text-sm font-bold">{backLinkTitle.trim()}</span>
      ) : null}
      {showAnalyticsControls ? (
        <>
          <RangeSlider
            {...ANALYTICS_RANGE_SLIDER_MOCK}
            label="Период"
            className="w-auto shrink-0 bg-surface-secondary/80 backdrop-blur-sm"
          />
          <div className="ml-auto pointer-events-none shrink-0 opacity-45">
            <HeaderBranchesDropdown />
          </div>
        </>
      ) : null}
    </div>
  );
}
