'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { useState } from 'react';

import { selectAnalyticsOwner } from '@/redux/analyticsFilters/createDashboardLoader';
import { useAppSelector } from '@/redux/hooks';
import { ButtonLink } from '@/components/ButtonLink';
import type { FinanceReportsApiResponse } from '@/types/features/analytics';

import { TableAnalytics } from './TableAnalytics';

interface AnalyticsFullTableProps {
  title: string;
  hideTitle?: string;
  dashboardData: FinanceReportsApiResponse | null;
  loading: boolean;
  onLoad: () => void;
}

export function AnalyticsFullTable({
  title,
  hideTitle,
  dashboardData,
  loading,
  onLoad,
}: AnalyticsFullTableProps) {
  const owner = useAppSelector(selectAnalyticsOwner);
  const [isOpen, setIsOpen] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  if (loadedFor !== null && loadedFor !== owner) {
    setLoadedFor(null);
    setIsOpen(false);
  }

  const resolvedHideTitle = hideTitle ?? `Скрыть ${title.charAt(0).toLowerCase()}${title.slice(1)}`;

  const handleToggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && (loadedFor !== owner || (!loading && !dashboardData))) {
      setLoadedFor(owner);
      onLoad();
    }
  };

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={handleToggle}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? resolvedHideTitle : title}
          {isOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isOpen ? (
        loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted">
            <Spinner size="sm" />
            <span>Загрузка данных…</span>
          </div>
        ) : (
          <TableAnalytics dashboardData={dashboardData} />
        )
      ) : null}
    </>
  );
}
