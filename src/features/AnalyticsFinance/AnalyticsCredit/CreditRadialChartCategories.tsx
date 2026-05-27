'use client';

import { Card } from '@heroui/react';
import { RadialChart } from '@/components/RadialChart';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  visualDataCurrentViewSetCurrentSlice,
  visualDataCurrentViewSetShowStacked,
} from '@/redux/analytics/analyticsSlice';
import { formatValueMillions } from '@/lib/utils';

export function CreditRadialChartCategories() {
  const dispatch = useAppDispatch();
  const view = useAppSelector((state) => state.analytics.visualDataCurrentView);

  const currentSlice = view?.currentSlice ?? -1;
  const twv = view?.areaChartPeriodTotals || [];
  const spi = view?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);

  const breakdown = view?.radialChartCategorySlices || [];
  const periodLabel = twv[spi]?.label ?? '';
  const periodValue = Number(twv[spi]?.value ?? 0);

  return (
    <Card className="flex flex-col">
      <Card.Header className="items-center pb-0">
        <Card.Title className="font-bold">Структура кредиторской задолженности на {periodLabel}</Card.Title>
        <Card.Description className="mt-2">
          <span className="font-bold text-foreground">
            ${formatValueMillions(periodValue)}
          </span>
        </Card.Description>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <RadialChart
          chartData={breakdown}
          legendSelectedIndex={currentSlice}
          onChartClick={(clickIndex) => {
            dispatch(visualDataCurrentViewSetCurrentSlice(clickIndex === currentSlice ? -1 : clickIndex));
            dispatch(visualDataCurrentViewSetShowStacked(true));
          }}
        />
      </Card.Content>
    </Card>
  );
}