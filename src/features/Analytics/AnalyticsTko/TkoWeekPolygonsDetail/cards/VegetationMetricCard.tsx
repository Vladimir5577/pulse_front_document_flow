'use client';

import { Card } from '@heroui/react';

import { TkoRootMetricKey } from '@/types/features/analyticsTko';

import {
  cardRowClassName,
  cardRowZebra,
  cardTitleClassName,
  cardValueClassName,
  formatValueWithUnit,
  type MetricCardProps,
} from '../cardShared';

export function VegetationMetricCard({ data }: MetricCardProps) {
  const vegetationMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.VegetationVolume);
  const total = data.totals[vegetationMetric?.key ?? ''];

  if (!vegetationMetric) return;

  return (
    <Card className="flex flex-col gap-3">
      <Card.Header className="flex flex-col items-start gap-1 pb-0">
        <span className={cardTitleClassName}>Растительные</span>
        <span className={cardValueClassName}>
          {formatValueWithUnit(total, vegetationMetric.unit)}
        </span>
      </Card.Header>
      <Card.Content className="flex-grow">
        <ul className="flex flex-col">
          {data.rows.map((row, index) => (
            <li
              key={row.polygonId}
              className={`${cardRowClassName} ${cardRowZebra(index)}`}
            >
              <span className="shrink-0 font-medium">
                {formatValueWithUnit(row.values[vegetationMetric.key], vegetationMetric.unit)}
              </span>
            </li>
          ))}
        </ul>
      </Card.Content>
    </Card>
  );
}
