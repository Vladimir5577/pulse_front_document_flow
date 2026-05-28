'use client';

import { Table } from '@heroui/react';
import { useAppSelector } from '@/redux/hooks';
import type { AnalyticsHrMetricNode } from '@/types/features/analyticsEmployees';
import { TableCommon } from '@/components/TableCommon';
import HeaderDashboard from '@/features/HeaderDashboard';
import { TurnoverChart } from './TurnoverChart';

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

export default function AnalyticsEmployeesTurnover() {
  const { dashboardData } = useAppSelector((state) => state.analyticsEmployees);
  const weeks = dashboardData?.weeks ?? [];
  const weekColumns = weeks.map((week) => ({
    id: week.endDate,
    label: formatWeekLabel(week.endDate),
    reports: week.reports,
  }));
  const periodStart = weeks.length ? [...weeks].map((week) => week.startDate).sort()[0] : null;
  const periodEnd = weeks.length ? [...weeks].map((week) => week.endDate).sort().at(-1) ?? null : null;
  const periodLabel =
    periodStart && periodEnd
      ? `с ${formatWeekLabel(periodStart)} до ${formatWeekLabel(periodEnd)}`
      : null;

  const branchRows = BRANCH_METRICS.map(({ staffActualKey, firedKey }) => {
    const firstMetric = weekColumns
      .map((week) => findMetricByKey(week.reports, staffActualKey))
      .find((metric) => metric !== null);

    const staffValues = weekColumns.map((week) => findMetricByKey(week.reports, staffActualKey)?.valueNumber ?? null);
    const firedValues = weekColumns.map((week) => findMetricByKey(week.reports, firedKey)?.valueNumber ?? null);
    const avgStaff = average(staffValues);
    const totalFired = sum(firedValues);

    return {
      metricKey: staffActualKey,
      name: (firstMetric?.name.split('—')[1] || '').trim() ?? staffActualKey,
      staffValues,
      firedValues,
      avgStaff,
      totalFired,
      ratio: avgStaff == null || avgStaff === 0 ? null : totalFired / avgStaff,
    };
  });

  return (
    <>
      <HeaderDashboard backLinkTitle="Аналитика кадров" />
      <div className="p-2 md:p-6">
        <h1 className="mb-4 text-xl font-semibold">
          Рейтинг филиалов по текучести кадров за период {periodLabel ? ` ${periodLabel}` : ''}
        </h1>
        <TurnoverChart rows={branchRows} />

        <h5 className="text-foreground py-2 text-xs text--align-end">
          Данные для расчета графика hr_staff_actual_*, hr_fired_*
        </h5>
        <TableCommon ariaLabel="Таблица филиалов по численности">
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
                    {row.ratio == null ? '—' : `${row.totalFired} / ${row.avgStaff!.toFixed(2)} = `}
                  </span>
                  <b>{row?.ratio?.toFixed(5)}</b>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </TableCommon>
      </div>
    </>
  );
}
