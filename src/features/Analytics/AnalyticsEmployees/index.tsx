'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';

import { KpiCard } from '@/components/KpiCard';
import { AnalyticsFullTable } from '@/features/Analytics/components/AnalyticsFullTable';
import { AnalyticsOverviewPeriodBar } from '@/features/Analytics/components/AnalyticsOverviewPeriodBar';
import { useAnalyticsOverviewPeriod } from '@/features/Analytics/hooks/useAnalyticsOverviewPeriod';
import {
  buildOverviewKpiMetric,
  resolveOverviewDeltaColor,
  resolveOverviewPeriodWeeks,
} from '@/features/Analytics/utils/overviewUtils';
import { setEmployeesOverviewPeriod } from '@/redux/analyticsEmployees/analyticsEmployeesSlice';
import {
  fetchEmployeesDashboardData,
  fetchEmployeesOverview,
} from '@/redux/analyticsEmployees/analyticsEmployeesThunk';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { HrRootMetricKey } from '@/types/features/analyticsEmployees';

export default function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, overviewData } = useAppSelector(
    (state) => state.analyticsEmployees,
  );
  const { period: overviewPeriod, setPeriod: handlePeriodChange } =
    useAnalyticsOverviewPeriod(setEmployeesOverviewPeriod);

  useEffect(() => {
    void dispatch(fetchEmployeesOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const headcount = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.StaffActualTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );
  const hired = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.HiredTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );
  const fired = buildOverviewKpiMetric(
    metricsByKey.get(HrRootMetricKey.FiredTotal),
    overviewPeriod,
    { formatValue: (v) => String(v), fallbackUnit: 'чел.' },
  );

  const chartLimit = resolveOverviewPeriodWeeks(overviewPeriod, overviewData);

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={handlePeriodChange}
      />

      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
        <Link href={`/analytics-employees/staff-actual?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Всего Сотрудников"
            value={headcount.kpiCurrent}
            unit="человек"
            delta={headcount.kpiChangePercent}
            deltaDir={headcount.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(headcount.kpiChangeDirection, 'positive-up')}
            deltaSuffix="к среднему"
            spark={headcount.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href={`/analytics-employees/staff-hired?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Принято Сотрудников"
            value={hired.kpiCurrent}
            unit="человек"
            delta={hired.kpiChangePercent}
            deltaDir={hired.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(hired.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={hired.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
        <Link href={`/analytics-employees/staff-fired?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Уволено Сотрудников"
            value={fired.kpiCurrent}
            unit="человек"
            delta={fired.kpiChangePercent}
            deltaDir={fired.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(fired.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={fired.kpiTrend}
            sparkColor="accent"
            isHoverEffect
          />
        </Link>
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <div>
          <Link
            className="mt-2 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline"
            href={`/analytics-employees/employees-turnover?limit=${chartLimit}`}
          >
            Текучесть кадров
          </Link>
        </div>
        <AnalyticsFullTable
          title="Полные данные аналитики кадров"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => {
            void dispatch(
              fetchEmployeesDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }),
            );
          }}
        />
      </div>
    </>
  );
}
