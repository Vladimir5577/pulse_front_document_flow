'use client';

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { Button, Table } from '@heroui/react';
import { useEffect, useMemo, useState } from 'react';
import { TurnoverChart } from '@/features/Analytics/AnalyticsEmployees/EmployeesTurnover/TurnoverChart';
import { ButtonLink } from '@/components/ButtonLink';
import { TableCommon } from '@/components/TableCommon';
import { formatDateHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { AnalyticsHrMetricNode } from '@/types/features/analyticsEmployees';
import { PartyChart } from './PartyChart';
import { RatingDiffChart } from './RatingDiffChart';

const BRANCH_METRICS = [
  { staffActualKey: 'hr_staff_actual_head_office', firedKey: 'hr_fired_head_office' },
  { staffActualKey: 'hr_staff_actual_donetsk', firedKey: 'hr_fired_donetsk' },
  { staffActualKey: 'hr_staff_actual_mariupol', firedKey: 'hr_fired_mariupol' },
  { staffActualKey: 'hr_staff_actual_makeevka', firedKey: 'hr_fired_makeevka' },
  { staffActualKey: 'hr_staff_actual_shakhtersk', firedKey: 'hr_fired_shakhtersk' },
  { staffActualKey: 'hr_staff_actual_gorlovka', firedKey: 'hr_fired_gorlovka' },
  { staffActualKey: 'hr_staff_actual_enakievo', firedKey: 'hr_fired_enakievo' },
] as const;

const TURNOVER_RATING_MULTIPLIER = 30;
const TURNOVER_MAX_SCORE = 70;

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
    .replace('головная организация', 'Головная')
    .replace('филиал', '')
    .trim() || fallback;
}

export default function AnalyticsSummary() {
  const { dashboardData, loading } = useAppSelector((state) => state.analyticsSummary);
  const weeks = useMemo(() => dashboardData?.weeks ?? [], [dashboardData]);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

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

  const branchRatingSummary = BRANCH_METRICS.map(({ staffActualKey }, index) => {
    const branchKey = staffActualKey.replace('hr_staff_actual_', '');
    const turnoverRow = branchRows[index]!;
    const partyMetricKey = `hr_party_members_${branchKey}`;
    const partyChild = partyMembersTotal?.children.find((child) => child.metric_key === partyMetricKey);
    const partyRow = partyMembersData.find(
      (row) =>
        partyChild != null
        && row.branch === extractBranchName(partyChild.name, partyMetricKey),
    );

    const partyPercent =
      partyChild != null && partyRow?.percentLabel !== '—' ? partyRow?.percent ?? null : null;
    const turnoverPercent =
      turnoverRow.ratio == null ? null : Number((turnoverRow.ratio * 100).toFixed(2));
    const turnoverRatingScore =
      turnoverPercent != null
        ? Number((TURNOVER_MAX_SCORE - TURNOVER_RATING_MULTIPLIER * turnoverPercent).toFixed(2))
        : null;
    const ratingDiff =
      turnoverRatingScore == null
        ? null
        : partyChild != null && partyPercent != null
          ? Number((partyPercent + turnoverRatingScore).toFixed(2))
          : turnoverRatingScore;

    return {
      name: turnoverRow.name,
      partyPercent,
      turnoverPercent,
      turnoverRatingScore,
      ratingDiff,
    };
  }).sort((a, b) => (b.ratingDiff ?? 0) - (a.ratingDiff ?? 0));

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {periodLabel ? (
            <p className="text-xl font-bold tabular-nums text-muted-foreground">{periodLabel}</p>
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

      <h3 className="mb-3 text-base font-medium">
        Сводный рейтинг филиалов по метрикам: «процент вступивших в партию» и  «процент текучести кадров»
      </h3>
      <RatingDiffChart data={branchRatingSummary} />

      <ButtonLink
        className="mb-2 text-md font-semibold underline-offset-4"
        onPress={() => setIsDetailsOpen((prev) => !prev)}
      >
        <span className="inline-flex items-center gap-1">
          {isDetailsOpen ? 'Скрыть подробные данные сводного рейтинга' : 'Подробные данные сводного рейтинга'}
          {isDetailsOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
        </span>
      </ButtonLink>
      {isDetailsOpen ? (
        <>
          <h2 className="mb-3 text-lg font-semibold">Сводный рейтинг филиалов</h2>
          <TableCommon className="mb-4" ariaLabel="Сводный рейтинг филиалов">
            <Table.Header>
              <Table.Column isRowHeader>Филиал</Table.Column>
              <Table.Column>% вступивших в партию (больше — лучше)</Table.Column>
              <Table.Column>1 × % вступивших в партию, баллы</Table.Column>
              <Table.Column>Текучесть кадров, % (меньше — лучше)</Table.Column>
              <Table.Column>{`${TURNOVER_MAX_SCORE} − ${TURNOVER_RATING_MULTIPLIER} × % текучесть, баллы`}</Table.Column>
            </Table.Header>
            <Table.Body>
              {branchRatingSummary.map((row) => (
                <Table.Row key={row.name} id={row.name}>
                  <Table.Cell>
                    <span className="text-sm">{row.name}</span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-sm tabular-nums">
                      {row.partyPercent == null ? '—' : `${row.partyPercent}%`}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-sm tabular-nums">
                      {row.partyPercent == null ? '—' : `${row.partyPercent}`}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-sm tabular-nums">
                      {row.turnoverPercent == null ? '—' : `${row.turnoverPercent}%`}
                    </span>
                  </Table.Cell>
                  <Table.Cell>
                    <span className="text-sm tabular-nums">
                      {row.turnoverRatingScore == null ? '—' : row.turnoverRatingScore}
                    </span>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </TableCommon>

          <h2 className="mb-3 text-lg font-semibold">Текучесть кадров</h2>
          <TurnoverChart rows={branchRows} />

          <h2 className="mb-3 text-lg font-semibold">Процент вступивших в партию</h2>
          <PartyChart data={partyMembersData} />
        </>
      ) : null}
    </>
  );
}
