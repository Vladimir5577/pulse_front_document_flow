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
import { setAppealsOverviewPeriod } from '@/redux/analyticsAppeals/analyticsAppealsSlice';
import {
  fetchAppealsDashboardData,
  fetchAppealsOverview,
} from '@/redux/analyticsAppeals/analyticsAppealsThunk';
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

const APPEALS_KPI_CARDS = [
  {
    href: '/analytics-appeals/appeals',
    title: 'Обращения',
    metricKey: CitizenAppealsRootMetricKey.AppealsTotal,
    deltaColorMode: 'neutral',
  },
  {
    href: '/analytics-appeals/voicemail',
    title: 'Голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailTotal,
    deltaColorMode: 'neutral',
  },
  {
    href: '/analytics-appeals/voicemail-unprocessed',
    title: 'Необработанные голосовые',
    metricKey: CitizenAppealsRootMetricKey.VoicemailUnprocessedTotal,
    deltaColorMode: 'positive-down',
  },
  {
    href: '/analytics-appeals/calls',
    title: 'Всего звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsTotal,
    deltaColorMode: 'neutral',
  },
  {
    href: '/analytics-appeals/calls-unanswered',
    title: 'Неотвечено звонков',
    metricKey: CitizenAppealsRootMetricKey.CallsUnansweredTotal,
    deltaColorMode: 'positive-down',
  },
] as const;

export default function AnalyticsPage() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, overviewData } = useAppSelector((state) => state.analyticsAppeals);
  const { period: overviewPeriod, setPeriod: handlePeriodChange } =
    useAnalyticsOverviewPeriod(setAppealsOverviewPeriod);

  useEffect(() => {
    void dispatch(fetchAppealsOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const chartLimit = resolveOverviewPeriodWeeks(overviewPeriod, overviewData);

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={handlePeriodChange}
      />

      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {APPEALS_KPI_CARDS.map(({ href, title, metricKey, deltaColorMode }) => {
          const kpi = buildOverviewKpiMetric(metricsByKey.get(metricKey), overviewPeriod, {
            formatValue: (v) => String(v),
          });

          return (
            <Link key={href} href={`${href}?limit=${chartLimit}`} className="block">
              <KpiCard
                title={title}
                value={kpi.kpiCurrent}
                unit={kpi.unit}
                delta={kpi.kpiChangePercent}
                deltaDir={kpi.kpiChangeDirection}
                deltaColor={resolveOverviewDeltaColor(kpi.kpiChangeDirection, deltaColorMode)}
                deltaSuffix="к среднему"
                spark={kpi.kpiTrend}
                sparkColor="accent"
                isHoverEffect
              />
            </Link>
          );
        })}
      </div>
      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AnalyticsFullTable
          title="Полные данные аналитики обращений"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => {
            void dispatch(
              fetchAppealsDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }),
            );
          }}
        />
      </div>
    </>
  );
}
