'use client';

import { Card } from '@heroui/react';

import { analyticsChartColors } from '@/config';
import { TkoRootMetricKey } from '@/types/features/analyticsTko';

import {
  cardClassName,
  cardHeaderClassName,
  cardRowClassName,
  cardRowZebra,
  cardTitleClassName,
  cardValueClassName,
  formatValueWithUnit,
  type MetricCardProps,
} from '../cardShared';

export function TerminalMetricCard({ data }: MetricCardProps) {
  const terminalMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.TerminalVolume);
  const total = data.totals[terminalMetric?.key ?? ''];

  if (!terminalMetric) return;

  return (
    <Card className={cardClassName}>
      <Card.Header className={cardHeaderClassName}>
        <span className={cardTitleClassName}>{terminalMetric.name}</span>
        <span className={cardValueClassName}>
          Всего: {formatValueWithUnit(total, terminalMetric.unit)}
        </span>
      </Card.Header>
      <Card.Content className="flex-grow">
        <ul className="flex flex-col">
          {data.rows.map((row, index) => {
            const value = row.values[terminalMetric.key];
            const percent = value != null && total ? (value / total) * 100 : null;

            return (
              <li
                key={row.polygonId}
                className={`${cardRowClassName} ${cardRowZebra(index)}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-1.5 shrink-0 rounded-full print:hidden"
                    style={{ backgroundColor: analyticsChartColors[index % analyticsChartColors.length] }}
                  />
                  <span className="truncate text-foreground">{row.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-medium">
                    {formatValueWithUnit(value, '')}
                  </span>
                  {percent != null && (
                    <span className="tabular-nums text-muted-foreground">
                      ({percent.toFixed(1)}%)
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Card.Content>
    </Card>
  );
}
