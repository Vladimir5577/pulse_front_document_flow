'use client';

import { memo, useCallback, useState } from 'react';
import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import { ButtonLink } from '@/components/ButtonLink';
import { TableAnalytics } from '@/features/Analytics/components/TableAnalytics';
import type { MetricValueClickHandler } from '@/features/Analytics/components/TableAnalytics/MetricValue';
import { useAppSelector } from '@/redux/hooks';
import { FinanceReportsApiResponse } from '@/types/features/analytics';

import { parseTkoMetricKey } from './utils/parseTkoMetricKey';

type TkoFullTableProps = {
  onValueClick: MetricValueClickHandler;
};

export const TkoFullTable = memo(function TkoFullTable({ onValueClick }: TkoFullTableProps) {
  const dashboardData = useAppSelector((state) => state.analyticsTko.dashboardData);
  const [isOpen, setIsOpen] = useState(false);
  const isValueClickable = useCallback(
    (metricKey: string) => Boolean(parseTkoMetricKey(metricKey).polygonId),
    [],
  );

  return (
    <>
      <ButtonLink className="mb-2 text-md font-semibold underline-offset-4" onPress={() => setIsOpen((prev) => !prev)}>
        <span className="inline-flex items-center gap-1">
          {isOpen ? 'Скрыть полные данные аналитики ТКО' : 'Полные данные аналитики ТКО'}
          {isOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isOpen && (
        <TableAnalytics
          onValueClick={onValueClick}
          isValueClickable={isValueClickable}
          dashboardData={dashboardData as FinanceReportsApiResponse}
        />
      )}
    </>
  );
});
