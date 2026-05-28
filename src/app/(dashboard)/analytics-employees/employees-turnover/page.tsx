'use client';

import HeaderDashboard from '@/features/HeaderDashboard';
import { Table } from '@heroui/react';
import { useAppSelector } from '@/redux/hooks';
import type { AnalyticsHrMetricNode } from '@/types/features/analyticsEmployees';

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

function formatWeekLabel(endDate: string): string {
  const [year, month, day] = endDate.split('-');
  return `${day}.${month}.${year}`;
}

function average(values: Array<number | null>): number | null {
  const numbers = values.filter((value): value is number => value !== null);
  if (!numbers.length) {
    return null;
  }
  const total = numbers.reduce((sum, value) => sum + value, 0);
  return total / numbers.length;
}

function sum(values: Array<number | null>): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export default function AnalyticsEmployeesTurnoverPage() {
  const { dashboardData } = useAppSelector((state) => state.analyticsEmployees);
  const weeks = dashboardData?.weeks ?? [];
  const weekColumns = weeks.map((week) => ({
    id: week.endDate,
    label: formatWeekLabel(week.endDate),
    reports: week.reports,
  }));

  const branchRows = BRANCH_METRICS.map(({ staffActualKey, firedKey }) => {
    const firstMetric = weekColumns
      .map((week) => findMetricByKey(week.reports, staffActualKey))
      .find((metric) => metric !== null);

    return {
      metricKey: staffActualKey,
      name: firstMetric?.name ?? staffActualKey,
      staffValues: weekColumns.map((week) => findMetricByKey(week.reports, staffActualKey)?.valueNumber ?? null),
      firedValues: weekColumns.map((week) => findMetricByKey(week.reports, firedKey)?.valueNumber ?? null),
    };
  });

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика кадров" />
      <div className="p-2 md:p-6">
        <h1 className="mb-4 text-xl font-semibold">Аналитика текучести сотрудников</h1>
        <Table variant="primary">
          <Table.ScrollContainer>
            <Table.Content aria-label="Таблица филиалов по численности" className="min-w-[640px]">
              <Table.Header>
                <Table.Column isRowHeader>Филиал</Table.Column>
                {weekColumns.map((week) => (
                  <Table.Column key={`${week.id}-staff`}>{week.label} (Штат)</Table.Column>
                ))}
                {weekColumns.map((week) => (
                  <Table.Column key={`${week.id}-fired`}>{week.label} (Уволено)</Table.Column>
                ))}
                <Table.Column>Уволено/Штат</Table.Column>
              </Table.Header>
              <Table.Body>
                {branchRows.map((row) => (
                  <Table.Row key={row.metricKey} id={row.metricKey}>
                    <Table.Cell>
                      <span className="text-sm">{row.name}</span>
                    </Table.Cell>
                    {row.staffValues.map((value, valueIndex) => (
                      <Table.Cell key={`${row.metricKey}-staff-${valueIndex}`}>
                        <span className="text-sm tabular-nums">{value ?? '—'}</span>
                      </Table.Cell>
                    ))}
                    {row.firedValues.map((value, valueIndex) => (
                      <Table.Cell key={`${row.metricKey}-fired-${valueIndex}`}>
                        <span className="text-sm tabular-nums">{value ?? '—'}</span>
                      </Table.Cell>
                    ))}
                    <Table.Cell>
                      <span className="text-sm tabular-nums">
                        {(() => {
                          const avgStaff = average(row.staffValues);
                          const totalFired = sum(row.firedValues);
                          if (avgStaff == null || avgStaff === 0) {
                            return '—';
                          }
                          return `${totalFired} / ${avgStaff.toFixed(2)} = ${(totalFired / avgStaff).toFixed(5)}`;
                        })()}
                      </span>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </div>
    </>
  );
}
