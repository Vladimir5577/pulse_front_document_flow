'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/AnalyticsOverview/AnalyticsOverviewPeriodBar';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
} from '@/features/Analytics/AnalyticsOverview/overviewUtils';
import { setClientsDepartmentOverviewPeriod } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentSlice';
import { fetchClientsDepartmentOverview } from '@/redux/analyticsClientsDepartment/analyticsClientsDepartmentThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { ClientsDepartmentRootMetricKey } from '@/types/features/analyticsClientsDepartment';

import { ClientsDepartmentFullTable } from './ClientsDepartmentFullTable';

export default function AnalyticsClientsDepartment() {
  const dispatch = useAppDispatch();
  const { overviewData, overviewPeriod } = useAppSelector(
    (state) => state.analyticsClientsDepartment,
  );

  useEffect(() => {
    void dispatch(fetchClientsDepartmentOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const applyCount = buildOverviewKpiMetric(
    metricsByKey.get(ClientsDepartmentRootMetricKey.ContractApplicationsApplyCount),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'шт.' },
  );

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={(period) => dispatch(setClientsDepartmentOverviewPeriod(period))}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href="/analytics-clients-department/contract-applications" className="block">
          <KpiCard
            title="Заявки на договор"
            value={applyCount.kpiCurrent}
            unit={applyCount.unit}
            delta={applyCount.kpiChangePercent}
            deltaDir={applyCount.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(applyCount.kpiChangeDirection, 'positive-up')}
            deltaSuffix="к среднему"
            spark={applyCount.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <ClientsDepartmentFullTable />
      </div>
    </>
  );
}
