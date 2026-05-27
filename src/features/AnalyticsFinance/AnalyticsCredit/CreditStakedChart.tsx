'use client';

import { Xmark } from '@gravity-ui/icons';
import { Card, Switch } from '@heroui/react';
import { StackedChart } from '@/components/StackedChart';
import { ButtonIcon } from '@/components/ButtonIcon';
import type { StackedChartDatum } from '@/types/charts';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  visualDataCurrentViewSetCurrentSlice,
  visualDataCurrentViewSetSelectedPeriodIndex,
  visualDataCurrentViewSetShowStacked,
} from '@/redux/analytics/analyticsSlice';

export function CreditStakedChart() {
  const dispatch = useAppDispatch();
  const view = useAppSelector((state) => state.analytics.visualDataCurrentView);

  const twv = view?.areaChartPeriodTotals || [];
  const stackedChartData =
    view?.areaChartStackedPoints ?? twv.map((point) => ({ label: point.label, value: point.value }));
  const stackSeries = view?.areaChartCategoryStackSeries?.length
    ? view.areaChartCategoryStackSeries
    : undefined;
  const spi = view?.areaChartSelectedPeriodIndex ?? Math.max(twv.length - 1, 0);
  const currentSlice = view?.currentSlice ?? -1;
  const showStacked = view?.showStacked ?? true;

  const useStacked = Boolean(showStacked && stackSeries?.length);
  const baseChartData = useStacked ? stackedChartData : twv.map((point) => ({ label: point.label, value: point.value }));
  const baseStackSeries = useStacked ? stackSeries : undefined;

  const sliceFocused =
    useStacked &&
    currentSlice >= 0 &&
    Boolean(baseStackSeries?.length) &&
    currentSlice < baseStackSeries!.length;

  const chartDataForView: StackedChartDatum[] = sliceFocused
    ? (baseChartData as StackedChartDatum[]).map((row) => {
      const key = baseStackSeries![currentSlice].dataKey;
      return {
        label: row.label,
        value: row.value,
        [key]: row[key],
      };
    }) : (baseChartData as StackedChartDatum[]);

  const stackSeriesForView = sliceFocused ? [baseStackSeries![currentSlice]] : baseStackSeries;

  return (
    <div className="col-span-1 flex flex-col gap-2 md:col-span-2">
      <Card className="min-h-full">
        <Card.Header>
          <Card.Title className="text-xl leading-7 font-semibold tracking-tight md:text-2xl">
            Кредиторская задолженность
            {sliceFocused ? (
              <div>
                {baseStackSeries![currentSlice].name}
                <ButtonIcon
                  label="Сбросить выбор категории"
                  size="sm"
                  variant="tertiary"
                  className="ml-2 text-danger bg-danger/10 active:bg-danger/15"
                  onPress={() => {
                    dispatch(visualDataCurrentViewSetCurrentSlice(-1));
                  }}
                >
                  <Xmark className="size-4" />
                </ButtonIcon>
              </div>
            ) : null}
          </Card.Title>
          <Card.Description className="mt-2 mb-2">
            Кредиторская задолженность за последние {twv.length} недель
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col gap-3">
          <div className="flex w-full flex-wrap items-center gap-2 text-muted-foreground">
            <Switch
              isSelected={showStacked}
              size="lg"
              onChange={() => {
                dispatch(visualDataCurrentViewSetShowStacked(!showStacked));
                dispatch(visualDataCurrentViewSetCurrentSlice(-1));
              }}
              isDisabled={!stackSeries?.length}
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <span className="font-bold text-sm">Разбить по категориям</span>
            </Switch>
          </div>
          <StackedChart
            chartData={chartDataForView}
            stackSeries={stackSeriesForView}
            selectedPeriodIndex={spi}
            onChartClick={(clickIndex) => {
              if (!sliceFocused) {
                dispatch(visualDataCurrentViewSetSelectedPeriodIndex(clickIndex));
              }
            }}
          />
        </Card.Content>
      </Card>
    </div>
  );
}
