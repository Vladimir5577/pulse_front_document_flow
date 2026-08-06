'use client';

import { Button, Spinner } from '@heroui/react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { ButtonLink } from '@/components/ButtonLink';
import { formatDayMonthHumanized } from '@/lib/utils';
import { resetWeekPolygonsData } from '@/redux/analyticsTko/analyticsTkoSlice';
import { fetchTkoWeekPolygonsData } from '@/redux/analyticsTko/analyticsTkoThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { GarbageTrucksBarChart } from './charts/GarbageTrucksBarChart';
import { TkoWeekPolygonsCards } from './TkoWeekPolygonsCards';

export default function TkoWeekPolygonsDetail() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { weekPolygonsData, weekPolygonsLoading, weekPolygonsError, dashboardData } = useAppSelector(
    (state) => state.analyticsTko,
  );

  const weekFromUrl = searchParams.get('week') ?? undefined;
  const [isRatingOpen, setIsRatingOpen] = useState(false);

  const availableWeeks = useMemo(() => dashboardData?.availableWeeks ?? [], [dashboardData]);
  const lastAvailableWeek = availableWeeks.at(-1)?.startDate;
  const selectedWeek = weekFromUrl ?? lastAvailableWeek;

  const setWeekInUrl = (week: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get('week') === week) return;
    params.set('week', week);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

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
    () => availableWeeks.findIndex((item) => item.startDate === selectedWeek),
    [availableWeeks, selectedWeek],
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
            onPress={() => prevWeek && setWeekInUrl(prevWeek)}
            aria-label="Предыдущая неделя"
          >
            <ChevronLeft />
            Пред. неделя
          </Button>
          <Button
            size="sm"
            variant="outline"
            isDisabled={!nextWeek || weekPolygonsLoading}
            onPress={() => nextWeek && setWeekInUrl(nextWeek)}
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
          <ButtonLink
            className="mb-2 text-md font-semibold underline-offset-4 print:hidden"
            onPress={() => setIsRatingOpen((prev) => !prev)}
          >
            <span className="inline-flex items-center gap-1">
              {isRatingOpen ? 'Скрыть рейтинг по удельному весу' : 'Показать рейтинг по удельному весу'}
              {isRatingOpen ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
            </span>
          </ButtonLink>
          {isRatingOpen ? <GarbageTrucksBarChart data={weekPolygonsData} /> : null}
          <TkoWeekPolygonsCards data={weekPolygonsData} />
        </>
      )}
    </>
  );
}
