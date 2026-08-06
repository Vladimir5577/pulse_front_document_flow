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

function sumValues(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a == null && b == null) return null;
  return (a ?? 0) + (b ?? 0);
}

export function ContainerScrapMetricCard({ data }: MetricCardProps) {
  const containersMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ContainersVolume);
  const scrapMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ScrapTrucksVolume);
  const weightMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ContainersScrapWeight);

  if (!containersMetric || !scrapMetric || !weightMetric) return;

  const totalVolume = sumValues(data.totals[containersMetric.key], data.totals[scrapMetric.key]);
  const totalWeight = data.totals[weightMetric.key];

  return (
    <Card className={cardClassName}>
      <Card.Header className={cardHeaderClassName}>
        <span className={cardTitleClassName}>Контейнеры + Ломовозы</span>
        <span className={cardValueMultiClassName}>
          <span className={cardTotalsColumnClassName}>
            {formatValueWithUnit(totalVolume, containersMetric.unit)}
          </span>
          <span>
            {formatValueWithUnit(totalWeight, weightMetric.unit)}
          </span>
          {totalWeight !== null && totalVolume !== null ?
            <span className={cardColumnLastClassName}>
              {formatValueWithUnit((totalWeight * 1000) / totalVolume, 'кг/м³')}
            </span> : null
          }
        </span>
      </Card.Header>
      <Card.Content className="flex-grow">
        <ul className="flex flex-col">
          {data.rows.map((row, index) => {
            const volume = sumValues(row.values[containersMetric.key], row.values[scrapMetric.key]);
            const weight = row.values[weightMetric.key];

            return (
              <li
                key={row.polygonId}
                className={`${cardRowMultiClassName} ${cardRowZebra(index)}`}
              >
                <span className={`inline-block shrink-0 font-medium ${cardColumnClassName}`}>
                  {formatValueWithUnit(volume, containersMetric.unit)}
                </span>
                <span className={`inline-block shrink-0 font-medium ${cardColumnClassName}`}>
                  {formatValueWithUnit(weight, weightMetric.unit)}
                </span>
                {!!weight && !!volume ? (
                  <span className={`shrink-0 font-medium ${cardColumnLastClassName}`}>
                    {formatValueWithUnit((weight * 1000) / volume, 'кг/м³')}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card.Content>
    </Card>
  );
}
