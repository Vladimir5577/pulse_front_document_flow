'use client';

import { Accordion } from '@heroui/react';
import { ChevronDown } from '@gravity-ui/icons';
import { memo } from 'react';

import type { AnalyticsTkoReportChildNode } from '@/types/features/analyticsTko';

import { TkoPolygonDetailTable } from './TkoPolygonDetailTable';

type TkoPolygonAccordionItemProps = {
  polygon: AnalyticsTkoReportChildNode;
  totalValue: number;
  isLoading: boolean;
  isContentVisible: boolean;
};

function formatPolygonTotalValue(value: number, unit: string): string {
  const formatted = value.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  return unit ? `${formatted} ${unit}` : formatted;
}

function TkoPolygonAccordionItem({
  polygon,
  totalValue,
  isContentVisible,
}: TkoPolygonAccordionItemProps) {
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
            <TkoPolygonDetailTable />
          </Accordion.Body>
        </Accordion.Panel> : null}
    </Accordion.Item>
  );
}

export default TkoPolygonAccordionItem;
