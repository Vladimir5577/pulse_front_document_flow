'use client';

import { Card } from '@heroui/react';

import { TkoRootMetricKey } from '@/types/features/analyticsTko';

import {
  cardClassName,
  cardColumnClassName,
  cardColumnLastClassName,
  cardHeaderClassName,
  cardRowMultiClassName,
  cardRowZebra,
  cardTitleClassName,
  cardTotalsColumnClassName,
  cardValueMultiClassName,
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
    <Card className={cardClassName}>
      <Card.Header className={cardHeaderClassName}>
        <span className={cardTitleClassName}>Вывоз ТКО Мусоровозы</span>
        <span className={cardValueMultiClassName}>
          <span className={cardTotalsColumnClassName}>
            {formatValueWithUnit(total, garbageTrucksMetric.unit)}
          </span>
          <span>
            {formatValueWithUnit(totalWeight, garbageTrucksWeightMetric.unit)}
          </span>
          {totalWeight !== null && total !== null ?
            <span className={cardColumnLastClassName}>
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
                <span className={`shrink-0 font-medium ${cardColumnLastClassName}`}>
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
