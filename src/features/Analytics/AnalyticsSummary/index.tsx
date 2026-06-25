'use client';

import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';
import { TurnoverChart } from '@/features/Analytics/AnalyticsEmployees/EmployeesTurnover/TurnoverChart';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { AnalyticsHrMetricNode } from '@/types/features/analyticsEmployees';
import { PartyChart } from './PartyChart';

const BRANCH_METRICS = [
  { staffActualKey: 'hr_staff_actual_head_office', firedKey: 'hr_fired_head_office' },
  { staffActualKey: 'hr_staff_actual_donetsk', firedKey: 'hr_fired_donetsk' },
  { staffActualKey: 'hr_staff_actual_mariupol', firedKey: 'hr_fired_mariupol' },
  { staffActualKey: 'hr_staff_actual_makeevka', firedKey: 'hr_fired_makeevka' },
  { staffActualKey: 'hr_staff_actual_shakhtersk', firedKey: 'hr_fired_shakhtersk' },
  { staffActualKey: 'hr_staff_actual_gorlovka', firedKey: 'hr_fired_gorlovka' },
  { staffActualKey: 'hr_staff_actual_enakievo', firedKey: 'hr_fired_enakievo' },
  { staffActualKey: 'hr_staff_actual_amvrosievka', firedKey: 'hr_fired_amvrosievka' },
] as const;

function findMetricByKey(nodes: AnalyticsHrMetricNode[], metricKey: string): AnalyticsHrMetricNode | null {
  for (const node of nodes) {
    if (node.metric_key === metricKey) {
      return node;
    }

    const nested = findMetricByKey(node.children, metricKey);
    if (nested) {
      return nested;
    }
  }

  return null;
}

function extractBranchName(name: string, fallback: string): string {
  const byDash = name.split('—')[1];
  if (byDash) {
    return byDash.trim();
  }

  return name
    .replace('Вступившие в партию', '')
    .replace('головная организация', 'Головная организация')
    .replace('филиал', '')
    .trim() || fallback;
}

export default function AnalyticsSummary() {
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsSummary);
  const weeks = useMemo(() => dashboardData?.weeks ?? [], [dashboardData]);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedWeekStart && weeks.length > 0) {
      setSelectedWeekStart(weeks[weeks.length - 1]?.startDate ?? null);
    }
  }, [selectedWeekStart, weeks]);

  const selectedWeekIndex = useMemo(() => {
    if (!selectedWeekStart) {
      return weeks.length - 1;
    }

    const found = weeks.findIndex((week) => week.startDate === selectedWeekStart);
    return found >= 0 ? found : weeks.length - 1;
  }, [selectedWeekStart, weeks]);

  const selectedWeek = selectedWeekIndex >= 0 ? weeks[selectedWeekIndex] : undefined;
  const lastWeekReports = selectedWeek?.reports ?? [];
  const prevWeek = selectedWeekIndex > 0 ? weeks[selectedWeekIndex - 1] : undefined;
  const nextWeek =
    selectedWeekIndex >= 0 && selectedWeekIndex < weeks.length - 1
      ? weeks[selectedWeekIndex + 1]
      : undefined;
  const periodLabel =
    selectedWeek?.startDate && selectedWeek?.endDate
      ? `${formatDateHumanized(selectedWeek.startDate)} — ${formatDateHumanized(selectedWeek.endDate)}`
      : '';

  const branchRows = BRANCH_METRICS.map(({ staffActualKey, firedKey }) => {
    const staffMetric = findMetricByKey(lastWeekReports, staffActualKey);
    const firedMetric = findMetricByKey(lastWeekReports, firedKey);

    const staffValue = staffMetric?.valueNumber ?? null;
    const totalFired = firedMetric?.valueNumber ?? 0;

    return {
      name: (staffMetric?.name.split('—')[1] || '').trim() || staffActualKey,
      ratio: staffValue == null || staffValue === 0 ? null : totalFired / staffValue,
      totalFired,
    };
  });

  const partyMembersTotal = findMetricByKey(lastWeekReports, 'hr_party_members_total');

  const partyMembersData = (partyMembersTotal?.children ?? [])
    .map((child) => {
      const value = child.valueNumber ?? 0;
      const staffActualKey = child.metric_key.replace('hr_party_members_', 'hr_staff_actual_');
      const staffActualValue = findMetricByKey(lastWeekReports, staffActualKey)?.valueNumber ?? null;
      const percent = staffActualValue && staffActualValue > 0
        ? Number(((value / staffActualValue) * 100).toFixed(2))
        : 0;
      const percentLabel = staffActualValue && staffActualValue > 0 ? `${percent}%` : '—';

      return {
        branch: extractBranchName(child.name, child.metric_key),
        value,
        percent,
        percentLabel,
      };
    })
    .sort((a, b) => a.percent - b.percent);

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {periodLabel ? (
            <p className="text-xl font-medium tabular-nums text-muted-foreground">{periodLabel}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            isDisabled={!prevWeek || loading}
            onPress={() => prevWeek && setSelectedWeekStart(prevWeek.startDate)}
            aria-label="Предыдущая неделя"
          >
            <ChevronLeft />
            Пред. неделя
          </Button>
          <Button
            size="sm"
            variant="outline"
            isDisabled={!nextWeek || loading}
            onPress={() => nextWeek && setSelectedWeekStart(nextWeek.startDate)}
            aria-label="Следующая неделя"
          >
            След. неделя
            <ChevronRight />
          </Button>
        </div>
      </div>

      <h2 className="mb-3 text-lg font-semibold">Текучесть кадров</h2>
      <TurnoverChart rows={branchRows} />
      <h2 className="mb-3 text-lg font-semibold">Процентное отношение вступивших в партию</h2>
      <PartyChart data={partyMembersData} />
    </>
  );
}
