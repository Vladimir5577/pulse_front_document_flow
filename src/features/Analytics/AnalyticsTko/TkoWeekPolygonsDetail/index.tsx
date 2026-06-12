'use client';

import { Button, Spinner } from '@heroui/react';
import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { useEffect, useMemo, useState } from 'react';

import { formatDayMonthHumanized } from '@/lib/utils';
import { resetWeekPolygonsData } from '@/redux/analyticsTko/analyticsTkoSlice';
import { fetchTkoWeekPolygonsData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { GarbageTrucksBarChart } from './charts/GarbageTrucksBarChart';
import { TkoWeekPolygonsCards } from './TkoWeekPolygonsCards';

export default function TkoWeekPolygonsDetail() {
  const dispatch = useAppDispatch();
  const { weekPolygonsData, weekPolygonsLoading, weekPolygonsError, dashboardData } = useAppSelector(
    (state) => state.analyticsTko,
  );

  const [selectedWeek, setSelectedWeek] = useState<string | undefined>(undefined);

  const availableWeeks = useMemo(() => dashboardData?.availableWeeks ?? [], [dashboardData]);
  const lastAvailableWeek = availableWeeks.at(-1)?.startDate;

  useEffect(() => {
    if (!selectedWeek && lastAvailableWeek) {
      setSelectedWeek(lastAvailableWeek);
    }
  }, [selectedWeek, lastAvailableWeek]);

  useEffect(() => {
    if (!selectedWeek) {
      return;
    }
    void dispatch(fetchTkoWeekPolygonsData({ week: selectedWeek }));
  }, [dispatch, selectedWeek]);

  useEffect(() => {
    return () => {
      dispatch(resetWeekPolygonsData());
    };
  }, [dispatch]);

  const week = weekPolygonsData?.week;
  const periodLabel = week
    ? `${formatDayMonthHumanized(week.start)} — ${formatDayMonthHumanized(week.end)}`
    : '';

  const currentWeekIndex = useMemo(
    () => availableWeeks.findIndex((item) => item.startDate === week?.start),
    [availableWeeks, week?.start],
  );
  const prevWeek = currentWeekIndex > 0 ? availableWeeks[currentWeekIndex - 1]?.startDate : undefined;
  const nextWeek =
    currentWeekIndex >= 0 && currentWeekIndex < availableWeeks.length - 1
      ? availableWeeks[currentWeekIndex + 1]?.startDate
      : undefined;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Детализация недели по полигонам и видам отходов
          </h2>
          {periodLabel && <p className="text-xl font-bold text-muted-foreground tabular-nums">
            {periodLabel}
          </p>}
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            isDisabled={!prevWeek || weekPolygonsLoading}
            onPress={() => prevWeek && setSelectedWeek(prevWeek)}
            aria-label="Предыдущая неделя"
          >
            <ChevronLeft />
            Пред. неделя
          </Button>
          <Button
            size="sm"
            variant="outline"
            isDisabled={!nextWeek || weekPolygonsLoading}
            onPress={() => nextWeek && setSelectedWeek(nextWeek)}
            aria-label="Следующая неделя"
          >
            След. неделя
            <ChevronRight />
          </Button>
        </div>
      </div>

      {weekPolygonsLoading && (
        <div className="flex justify-center py-10">
          <Spinner size="lg" />
        </div>
      )}

      {!weekPolygonsLoading && weekPolygonsError && (
        <p className="text-danger text-sm" role="alert">
          {weekPolygonsError}
        </p>
      )}

      {!weekPolygonsLoading && !weekPolygonsError && weekPolygonsData && (
        <>
          <GarbageTrucksBarChart data={weekPolygonsData} />
          <TkoWeekPolygonsCards data={weekPolygonsData} />
        </>
      )}
    </>
  );
}
