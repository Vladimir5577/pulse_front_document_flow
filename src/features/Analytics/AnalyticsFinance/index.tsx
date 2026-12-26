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
import { DEFAULT_ANALYTICS_PERIOD_WEEKS } from '@/redux/analyticsFilters/analyticsFiltersSlice';
import { setFinanceOverviewPeriod } from '@/redux/analyticsFinance/analyticsSlice';
import { fetchDashboardData, fetchFinanceOverview } from '@/redux/analyticsFinance/analyticsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { FinanceRootMetricKey } from '@/types/features/analytics';

export default function AnalyticsFinance() {
  const dispatch = useAppDispatch();
  const { dashboardData, loading, overviewData } = useAppSelector((state) => state.analytics);
  const { period: overviewPeriod, setPeriod: handlePeriodChange } =
    useAnalyticsOverviewPeriod(setFinanceOverviewPeriod);

  useEffect(() => {
    void dispatch(fetchFinanceOverview());
  }, [dispatch]);

  const metricsByKey = useMemo(
    () => new Map((overviewData?.metrics ?? []).map((m) => [m.metric_key, m])),
    [overviewData?.metrics],
  );

  const debit = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Debit), overviewPeriod);
  const credit = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Credit), overviewPeriod);
  const salary = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Salary), overviewPeriod);
  const taxes = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Taxes), overviewPeriod);
  const inflow = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Inflow), overviewPeriod);
  const outflow = buildOverviewKpiMetric(metricsByKey.get(FinanceRootMetricKey.Outflow), overviewPeriod);

  const chartLimit = resolveOverviewPeriodWeeks(overviewPeriod, overviewData);

  return (
    <>
      <AnalyticsOverviewPeriodBar
        period={overviewPeriod}
        periods={overviewData?.periods}
        onChange={handlePeriodChange}
      />

      <div className="analytics-kpi-group mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        <Link href={`/analytics-finance/debit?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Дебиторка"
            value={debit.kpiCurrent}
            unit="₽"
            delta={debit.kpiChangePercent}
            deltaDir={debit.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(debit.kpiChangeDirection, 'positive-down')}
            deltaSuffix="к среднему"
            spark={debit.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
        <Link href={`/analytics-finance/credit?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Кредиторка"
            value={credit.kpiCurrent}
            unit="₽"
            delta={credit.kpiChangePercent}
            deltaDir={credit.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(credit.kpiChangeDirection, 'positive-down')}
            deltaSuffix="к среднему"
            spark={credit.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
        <Link href={`/analytics-finance/salary?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Начисленная Зарплата"
            value={salary.kpiCurrent}
            unit="₽"
            delta={salary.kpiChangePercent}
            deltaDir={salary.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(salary.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={salary.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
        <Link href={`/analytics-finance/taxes?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Начисленные налоги"
            value={taxes.kpiCurrent}
            unit="₽"
            delta={taxes.kpiChangePercent}
            deltaDir={taxes.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(taxes.kpiChangeDirection, 'neutral')}
            deltaSuffix="к среднему"
            spark={taxes.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
        <Link href={`/analytics-finance/inflow?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Поступления средств"
            value={inflow.kpiCurrent}
            unit="₽"
            delta={inflow.kpiChangePercent}
            deltaDir={inflow.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(inflow.kpiChangeDirection, 'positive-up')}
            deltaSuffix="к среднему"
            spark={inflow.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
        <Link href={`/analytics-finance/outflow?limit=${chartLimit}`} className="block">
          <KpiCard
            title="Списания средств"
            value={outflow.kpiCurrent}
            unit="₽"
            delta={outflow.kpiChangePercent}
            deltaDir={outflow.kpiChangeDirection}
            deltaColor={resolveOverviewDeltaColor(outflow.kpiChangeDirection, 'positive-down')}
            deltaSuffix="к среднему"
            spark={outflow.kpiTrend}
            sparkColor="accent"
            isHoverEffect={true}
          />
        </Link>
      </div>

      <div className="flex flex-col gap-4 pt-5 pb-10">
        <AnalyticsFullTable
          title="Полные данные финансовой аналитики"
          dashboardData={dashboardData}
          loading={loading}
          onLoad={() => {
            void dispatch(fetchDashboardData({ limit: DEFAULT_ANALYTICS_PERIOD_WEEKS, offset: 0 }));
          }}
        />
      </div>
    </>
  );
}
