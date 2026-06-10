'use client';

import { Card } from '@heroui/react';

import { TkoRootMetricKey } from '@/types/features/analyticsTko';

import {
  cardColumnClassName,
  cardRowMultiClassName,
  cardRowZebra,
  cardTitleClassName,
  cardValueClassName,
  formatValueWithUnit,
  type MetricCardProps,
} from '../cardShared';

export function GarbageTrucksMetricCard({ data }: MetricCardProps) {
  const garbageTrucksMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.GarbageTrucksVolume);
  const garbageTrucksWeightMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.GarbageTrucksWeight);
  const total = data.totals[garbageTrucksMetric?.key ?? ''];
  const totalWeight = data.totals[garbageTrucksWeightMetric?.key ?? ''];

  if (!garbageTrucksMetric || !garbageTrucksWeightMetric) return;

  return (
    <Card className="flex flex-col gap-3">
      <Card.Header className="flex flex-col items-start gap-1 pb-0">
        <span className={cardTitleClassName}>Вывоз ТКО Мусоровозы</span>
        <span className={cardValueClassName}>
          <span className={cardColumnClassName}>
            {formatValueWithUnit(total, garbageTrucksMetric.unit)}
          </span>
          <span className={cardColumnClassName}>
            {formatValueWithUnit(totalWeight, garbageTrucksWeightMetric.unit)}
          </span>
          {totalWeight !== null && total !== null ?
            <span className={cardColumnClassName}>
              {formatValueWithUnit((totalWeight * 1000) / total, 'кг/м³')}
            </span> : null
          }
        </span>
      </Card.Header>
      <Card.Content className="flex-grow">
        <ul className="flex flex-col">
          {data.rows.map((row, index) => (
            <li
              key={row.polygonId}
              className={`${cardRowMultiClassName} ${cardRowZebra(index)}`}
            >
              <span className={`inline-block shrink-0 font-medium ${cardColumnClassName}`}>
                {formatValueWithUnit(row.values[garbageTrucksMetric.key], garbageTrucksMetric.unit)}
              </span>
              <span className={`inline-block shrink-0 font-medium ${cardColumnClassName}`}>
                {formatValueWithUnit(row.values[garbageTrucksWeightMetric.key], garbageTrucksWeightMetric.unit)}
              </span>
              {!!row.values[garbageTrucksWeightMetric.key] && !!row.values[garbageTrucksMetric.key] ? (
                <span className={`inline-block shrink-0 font-medium ${cardColumnClassName}`}>
                  {formatValueWithUnit(
                    (row.values[garbageTrucksWeightMetric.key] ?? 0) * 1000 / (row.values[garbageTrucksMetric.key] ?? 0),
                    'кг/м³'
                  )}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </Card.Content>
    </Card>
  );
}
