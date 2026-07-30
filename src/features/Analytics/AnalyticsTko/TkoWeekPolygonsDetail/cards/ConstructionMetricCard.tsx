'use client';

import { Card } from '@heroui/react';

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

export function ConstructionMetricCard({ data }: MetricCardProps) {
  const constructionMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ConstructionVolume);
  const total = data.totals[constructionMetric?.key ?? ''];

  if (!constructionMetric) return;

  return (
    <Card className={cardClassName}>
      <Card.Header className={cardHeaderClassName}>
        <span className={cardTitleClassName}>Строительные</span>
        <span className={cardValueClassName}>
          {formatValueWithUnit(total, 'т')}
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
                {formatValueWithUnit(row.values[constructionMetric.key], 'т')}
              </span>
            </li>
          ))}
        </ul>
      </Card.Content>
    </Card>
  );
}
