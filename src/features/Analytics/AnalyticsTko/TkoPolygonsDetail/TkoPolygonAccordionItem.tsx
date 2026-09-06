'use client';

import { Accordion, Spinner } from '@heroui/react';
import { ArrowDown, ArrowUp, ChevronDown } from '@gravity-ui/icons';
import { memo, useState } from 'react';

import { ButtonLink } from '@/components/ButtonLink';
import { TkoRootMetricKey, type AnalyticsTkoReportChildNode } from '@/types/features/analyticsTko';

import { TkoPolygonDetailTable } from './TkoPolygonDetailTable';
import { GarbageTrucksChart } from './charts/GarbageTrucksChart';

type TkoPolygonAccordionItemProps = {
  polygon: AnalyticsTkoReportChildNode;
  totalValue: number;
  isLoading: boolean;
  isContentVisible: boolean;
  /** Ошибка детализации — иначе панель при сбое оставалась визуально пустой. */
  error?: string | null;
};

function formatPolygonTotalValue(value: number, unit: string): string {
  const formatted = value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  return unit ? `${formatted} ${unit}` : formatted;
}

function TkoPolygonAccordionItem({
  polygon,
  totalValue,
  isLoading,
  isContentVisible,
  error = null,
}: TkoPolygonAccordionItemProps) {
  const [isCalcDataOpen, setIsCalcDataOpen] = useState(false);

  return (
    <Accordion.Item id={polygon.metric_key}>
      <Accordion.Heading>
        <Accordion.Trigger>
          <span className="flex items-center gap-2">
            {polygon.name}
            <span className="text-sm font-medium tabular-nums text-muted-foreground">
              ({formatPolygonTotalValue(totalValue, polygon.unit)})
            </span>
          </span>
          <Accordion.Indicator>
            <ChevronDown />
          </Accordion.Indicator>
        </Accordion.Trigger>
      </Accordion.Heading>
      {isContentVisible ?
        <Accordion.Panel>
          <Accordion.Body>
            {isLoading ? (
              <div className="flex justify-center py-10">
                <Spinner size="lg" />
              </div>
            ) : error ? (
              <p className="text-danger py-4 text-sm" role="alert">
                {error}
              </p>
            ) : (
              <>
                <GarbageTrucksChart
                  title="Удельный вес: Вывоз ТКО Мусоровозы"
                  volumeKeys={[TkoRootMetricKey.GarbageTrucksVolume]}
                  weightKey={TkoRootMetricKey.GarbageTrucksWeight}
                />
                <GarbageTrucksChart
                  title="Удельный вес: Контейнеры + Ломовозы"
                  volumeKeys={[TkoRootMetricKey.ContainersVolume, TkoRootMetricKey.ScrapTrucksVolume]}
                  weightKey={TkoRootMetricKey.ContainersScrapWeight}
                />
                <ButtonLink
                  className="mb-2 text-md font-semibold underline-offset-4"
                  onPress={() => setIsCalcDataOpen((prev) => !prev)}
                >
                  <span className="inline-flex items-center gap-1">
                    {isCalcDataOpen ? 'Скрыть данные для расчета' : 'Данные для расчета'}
                    {isCalcDataOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
                  </span>
                </ButtonLink>
                {isCalcDataOpen ? <TkoPolygonDetailTable /> : null}
              </>
            )}
          </Accordion.Body>
        </Accordion.Panel> : null}
    </Accordion.Item>
  );
}

export default TkoPolygonAccordionItem;
