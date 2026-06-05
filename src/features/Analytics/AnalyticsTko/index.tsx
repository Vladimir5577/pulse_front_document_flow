'use client';

import { useCallback, useRef, useState } from 'react';
import { KpiCard } from '@/components/KpiCard';
import { TkoFullTable } from './TkoFullTable';
import { TkoWeekModal } from './TkoWeekModal';
import type { MetricValueClickProps } from '@/components/TableAnalytics/MetricValue';
import { useAppSelector } from '@/redux/hooks';
import {
  TKO_KPI_DEFINITIONS,
  type AnalyticsTkoReportNode,
  type AnalyticsTkoSummaryWeek,
} from '@/types/features/analyticsTko';

function periodOverPeriodDeltaPct(series: number[]): { pct: string; dir: 'up' | 'down' | 'flat' } | null {
  if (series.length < 2) {
    return null;
  }
  const prev = series[series.length - 2]!;
  const last = series[series.length - 1]!;
  if (prev === 0) {
    if (last === 0) {
      return null;
    }
    return { pct: '—', dir: last > 0 ? 'up' : 'flat' };
  }
  const raw = ((last - prev) / prev) * 100;
  const dir = raw > 0 ? 'up' : raw < 0 ? 'down' : 'flat';
  return { pct: `${raw.toFixed(2)}%`, dir };
}

function sparkSafe(values: number[] | undefined): number[] | undefined {
  if (!values?.length) {
    return;
  }
  if (values.length < 2) {
    return [0, values[0]];
  }
  return values;
}

function rootMetricValue(reports: AnalyticsTkoReportNode[], metricKey: string): number | null {
  return reports.find((node) => node.metric_key === metricKey)?.valueNumber ?? null;
}

function rootMetricUnit(reports: AnalyticsTkoReportNode[], metricKey: string): string {
  return reports.find((node) => node.metric_key === metricKey)?.unit ?? '';
}

function extractRootMetricTrend(weeks: AnalyticsTkoSummaryWeek[], metricKey: string): number[] {
  return weeks.map((week) => rootMetricValue(week.reports, metricKey) ?? 0);
}

function formatKpiValue(value: number | null): string | number {
  if (value == null) {
    return '';
  }
  return Number.isInteger(value) ? value : value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

const kpiIcon = {
  icon: 'trash' as const,
  iconBg: 'var(--color-accent-soft)',
  iconColor: 'accent' as const,
};

export default function AnalyticsTko() {
  const dashboardData = useAppSelector((state) => state.analyticsTko.dashboardData);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedValue, setSelectedValue] = useState<MetricValueClickProps | null>(null);
  const modalOpenedAtRef = useRef(0);

  const weeks = dashboardData?.weeks ?? [];
  const lastWeek = weeks[weeks.length - 1];

  const handleValueClick = useCallback((valueProps: MetricValueClickProps) => {
    setSelectedValue(valueProps);
    modalOpenedAtRef.current = Date.now();
    window.setTimeout(() => setIsModalOpen(true), 0);
  }, []);

  const handleModalOpenChange = (open: boolean) => {
    if (!open && Date.now() - modalOpenedAtRef.current < 150) {
      return;
    }
    setIsModalOpen(open);
    if (!open) {
      setSelectedValue(null);
    }
  };

  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-4 md:mb-6 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4">
        {TKO_KPI_DEFINITIONS.map((kpi) => {
          const trend = extractRootMetricTrend(weeks, kpi.metricKey);
          const lastValue = lastWeek ? rootMetricValue(lastWeek.reports, kpi.metricKey) : null;
          const unit = lastWeek ? rootMetricUnit(lastWeek.reports, kpi.metricKey) : '';
          const delta = trend.length ? periodOverPeriodDeltaPct(trend) : null;

          return (
            <KpiCard
              key={kpi.metricKey}
              {...kpiIcon}
              title={kpi.title}
              value={formatKpiValue(lastValue)}
              unit={unit}
              delta={delta?.pct}
              deltaDir={delta?.dir}
              deltaSuffix="к прошлой неделе"
              spark={sparkSafe(trend)}
              sparkColor="accent"
            />
          );
        })}
      </div>
      <TkoFullTable onValueClick={handleValueClick} />
      {isModalOpen && selectedValue && (
        <TkoWeekModal
          isOpen
          onOpenChange={handleModalOpenChange}
          valueProps={selectedValue}
        />
      )}
    </>
  );
}
