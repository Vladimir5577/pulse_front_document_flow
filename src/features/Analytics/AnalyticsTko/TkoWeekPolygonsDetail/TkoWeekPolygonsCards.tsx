'use client';

import {
  TkoRootMetricKey,
  type AnalyticsTkoWeekPolygonsApiResponse,
} from '@/types/features/analyticsTko';

import { ConstructionMetricCard } from './cards/ConstructionMetricCard';
import { ContainerScrapMetricCard } from './cards/ContainerScrapMetricCard';
import { GarbageTrucksMetricCard } from './cards/GarbageTrucksMetricCard';
import { TerminalMetricCard } from './cards/TerminalMetricCard';
import { VegetationMetricCard } from './cards/VegetationMetricCard';

type TkoWeekPolygonsCardsProps = {
  data: AnalyticsTkoWeekPolygonsApiResponse;
};

export function TkoWeekPolygonsCards({ data }: TkoWeekPolygonsCardsProps) {
  const terminalMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.TerminalVolume);
  const garbageTrucksMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.GarbageTrucksVolume);
  const containersMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ContainersVolume);
  const vegetationMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.VegetationVolume);
  const constructionMetric = data.metrics.find((metric) => metric.key === TkoRootMetricKey.ConstructionVolume);

  return (
    <div className="grid grid-cols-1 gap-4 grid-cols-1 lg:grid-cols-6 xl:grid-cols-8">
      {terminalMetric && (
        <div className="col-span-2">
          <TerminalMetricCard
            data={data}
          />
        </div>
      )}
      {garbageTrucksMetric && (
        <div className="col-span-2 min-w-[300px]">
          <GarbageTrucksMetricCard
            data={data}
          />
        </div>
      )}
      {containersMetric && (
        <div className="col-span-2 min-w-[300px]">
          <ContainerScrapMetricCard
            data={data}
          />
        </div>
      )}
      {vegetationMetric && (
        <VegetationMetricCard
          data={data}
        />
      )}
      {constructionMetric && (
        <ConstructionMetricCard
          data={data}
        />
      )}
    </div>
  );
}
