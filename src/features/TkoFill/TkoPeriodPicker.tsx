'use client';

import { Calendar as CalendarIcon, ChevronDown } from '@gravity-ui/icons';
import { Button, Calendar, Popover } from '@heroui/react';
import {
  CalendarDate,
  type DateValue,
  getLocalTimeZone,
  today,
} from '@internationalized/date';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { I18nProvider } from 'react-aria-components';

import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchTkoWeekPolygonCounts } from '@/redux/tkoFill/tkoFillThunk';

import {
  getTkoMonthWeeks,
  isDateInTkoWeek,
  parseIsoCalendarDate,
  tkoWeekEndOf,
  tkoWeekStartOf,
} from './tkoWeek';

type TkoPeriodPickerProps = {
  weekStart: string | null;
  weekLabel: string | null;
  isLoading: boolean;
  onSelectWeek: (weekStartIso: string) => void;
};

const PERIOD_LABEL_CLASS =
  'text-foreground text-sm font-semibold whitespace-nowrap';

const monthNameFormatter = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  timeZone: 'UTC',
});

function formatMonthYear(date: CalendarDate): string {
  const rawMonth = monthNameFormatter.format(new Date(Date.UTC(date.year, date.month - 1, 1)));
  const month = rawMonth.charAt(0).toUpperCase() + rawMonth.slice(1);
  return `${month} ${date.year}`;
}

function toCalendarDate(value: DateValue): CalendarDate {
  if (value instanceof CalendarDate) return value;
  return new CalendarDate(value.year, value.month, value.day);
}

function getSelectedWeekStart(weekStart: string | null): CalendarDate | null {
  const parsed = parseIsoCalendarDate(weekStart);
  return parsed ? tkoWeekStartOf(parsed) : null;
}

function formatShortCalendarDate(date: CalendarDate): string {
  const day = String(date.day).padStart(2, '0');
  const month = String(date.month).padStart(2, '0');
  return `${day}.${month}`;
}

export function TkoPeriodPicker({
  weekStart,
  weekLabel,
  isLoading,
  onSelectWeek,
}: TkoPeriodPickerProps) {
  const dispatch = useAppDispatch();
  const weekPolygonCounts = useAppSelector((state) => state.tkoFill.weekPolygonCounts);
  const weekPolygonCountsLoading = useAppSelector(
    (state) => state.tkoFill.weekPolygonCountsLoading,
  );
  const weekPolygonCountsError = useAppSelector((state) => state.tkoFill.weekPolygonCountsError);

  const [isOpen, setIsOpen] = useState(false);
  const [isYearPickerOpen, setIsYearPickerOpen] = useState(false);
  const [hoveredWeekStart, setHoveredWeekStart] = useState<CalendarDate | null>(null);

  const todayDate = useMemo(() => today(getLocalTimeZone()), []);
  const currentWeekStart = useMemo(() => tkoWeekStartOf(todayDate), [todayDate]);
  const selectedWeekStart = useMemo(() => getSelectedWeekStart(weekStart), [weekStart]);
  const selectedWeekEnd = useMemo(
    () => (selectedWeekStart ? tkoWeekEndOf(selectedWeekStart) : null),
    [selectedWeekStart],
  );
  const hoveredWeekEnd = useMemo(
    () => (hoveredWeekStart ? tkoWeekEndOf(hoveredWeekStart) : null),
    [hoveredWeekStart],
  );

  const [focusedDate, setFocusedDate] = useState<CalendarDate>(
    () => selectedWeekStart ?? todayDate,
  );

  const visibleYear = focusedDate.year;
  const visibleMonth = focusedDate.month;
  const visibleWeeks = useMemo(
    () => getTkoMonthWeeks(new CalendarDate(visibleYear, visibleMonth, 1)),
    [visibleMonth, visibleYear],
  );
  const countsStartDate = visibleWeeks[0]?.start.toString() ?? '';
  const countsEndDate = visibleWeeks[visibleWeeks.length - 1]?.end.toString() ?? '';

  const isDisabled = isLoading || selectedWeekStart === null;
  const isCurrentWeekSelected =
    selectedWeekStart !== null && selectedWeekStart.compare(currentWeekStart) === 0;

  useEffect(() => {
    if (isDisabled) {
      setIsOpen(false);
      setIsYearPickerOpen(false);
      setHoveredWeekStart(null);
    }
  }, [isDisabled]);

  useEffect(() => {
    if (!isOpen || !countsStartDate || !countsEndDate) return;
    void dispatch(
      fetchTkoWeekPolygonCounts({
        startDate: countsStartDate,
        endDate: countsEndDate,
      }),
    );
  }, [countsEndDate, countsStartDate, dispatch, isOpen]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        if (isDisabled) return;
        setFocusedDate(selectedWeekStart ?? todayDate);
        setIsYearPickerOpen(false);
        setHoveredWeekStart(null);
        setIsOpen(true);
        return;
      }
      setIsOpen(false);
      setIsYearPickerOpen(false);
      setHoveredWeekStart(null);
    },
    [isDisabled, selectedWeekStart, todayDate],
  );

  const selectWeek = useCallback(
    (nextWeekStart: CalendarDate) => {
      setIsOpen(false);
      setIsYearPickerOpen(false);
      setHoveredWeekStart(null);
      if (isDisabled) return;
      if (selectedWeekStart && nextWeekStart.compare(selectedWeekStart) === 0) return;
      onSelectWeek(nextWeekStart.toString());
    },
    [isDisabled, onSelectWeek, selectedWeekStart],
  );

  const handleCalendarChange = useCallback(
    (value: DateValue | null) => {
      if (!value) return;
      const clickedDate = toCalendarDate(value);
      selectWeek(tkoWeekStartOf(clickedDate));
    },
    [selectWeek],
  );

  const handleFocusChange = useCallback((value: DateValue) => {
    setFocusedDate(toCalendarDate(value));
  }, []);

  const handleCellHoverStart = useCallback((date: CalendarDate) => {
    setHoveredWeekStart(tkoWeekStartOf(date));
  }, []);

  const handleCellHoverEnd = useCallback((date: CalendarDate) => {
    const weekStart = tkoWeekStartOf(date);
    setHoveredWeekStart((prev) => (prev && prev.compare(weekStart) === 0 ? null : prev));
  }, []);

  return (
    <Popover isOpen={isOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        aria-disabled={isDisabled || undefined}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={
          weekLabel
            ? `Выбрать период. Текущий период: ${weekLabel}`
            : 'Выбрать период'
        }
        className={cn(
          'text-foreground hover:bg-default/60 focus-visible:ring-accent/40 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 transition-colors outline-none focus-visible:ring-2',
          isOpen && 'bg-default/70',
          isDisabled && 'pointer-events-none opacity-50',
        )}
      >
        <CalendarIcon aria-hidden="true" className="size-4 shrink-0 text-accent" />
        <span className={PERIOD_LABEL_CLASS}>
          {weekLabel ? `Период ${weekLabel}` : 'Загрузка периода…'}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'text-muted size-3.5 shrink-0 transition-transform',
            isOpen && 'rotate-180',
          )}
        />
      </Popover.Trigger>

      <Popover.Content
        className="w-[min(94vw,384px)] p-0"
        offset={8}
        placement="bottom start"
      >
        <Popover.Dialog aria-label="Выбор периода" className="p-3">
          <I18nProvider locale="ru-RU">
            <div className="@container flex w-full items-start gap-[10px]">
              <Calendar
                aria-label="Выбор периода: неделя пятница — четверг"
                className="w-auto max-w-none min-w-0 flex-1 [&_tbody_td]:p-0"
                firstDayOfWeek="fri"
                focusedValue={focusedDate}
                isYearPickerOpen={isYearPickerOpen}
                value={selectedWeekStart ?? todayDate}
                onChange={handleCalendarChange}
                onFocusChange={handleFocusChange}
                onYearPickerOpenChange={setIsYearPickerOpen}
              >
                <Calendar.Header>
                  <Calendar.YearPickerTrigger aria-label="Выбрать год">
                    <Calendar.YearPickerTriggerHeading>
                      {formatMonthYear(focusedDate)}
                    </Calendar.YearPickerTriggerHeading>
                    <Calendar.YearPickerTriggerIndicator />
                  </Calendar.YearPickerTrigger>
                  <Calendar.NavButton slot="previous" aria-label="Предыдущий месяц" />
                  <Calendar.NavButton slot="next" aria-label="Следующий месяц" />
                </Calendar.Header>
                <Calendar.Grid>
                  <Calendar.GridHeader>
                    {(day) => (
                      <Calendar.HeaderCell className="font-semibold tracking-wide uppercase">
                        {day}
                      </Calendar.HeaderCell>
                    )}
                  </Calendar.GridHeader>
                  <Calendar.GridBody>
                    {(date) => {
                      const isTodayCell = date.compare(todayDate) === 0;
                      const inSelectedWeek =
                        selectedWeekStart !== null && isDateInTkoWeek(date, selectedWeekStart);
                      const inPreviewWeek =
                        hoveredWeekStart !== null && isDateInTkoWeek(date, hoveredWeekStart);
                      const isSelectedWeekStart =
                        inSelectedWeek &&
                        selectedWeekStart !== null &&
                        date.compare(selectedWeekStart) === 0;
                      const isSelectedWeekEnd =
                        inSelectedWeek &&
                        selectedWeekEnd !== null &&
                        date.compare(selectedWeekEnd) === 0;
                      const isPreviewWeekStart =
                        !inSelectedWeek &&
                        inPreviewWeek &&
                        hoveredWeekStart !== null &&
                        date.compare(hoveredWeekStart) === 0;
                      const isPreviewWeekEnd =
                        !inSelectedWeek &&
                        inPreviewWeek &&
                        hoveredWeekEnd !== null &&
                        date.compare(hoveredWeekEnd) === 0;

                      return (
                        <Calendar.Cell
                          key={date.toString()}
                          className={({ isHovered }) =>
                            cn(
                              inSelectedWeek && [
                                'text-foreground transform-none rounded-none opacity-100',
                                isSelectedWeekStart || isSelectedWeekEnd
                                  ? 'bg-[color-mix(in_oklab,var(--accent)_26%,var(--surface))] font-semibold'
                                  : isHovered
                                    ? 'bg-[color-mix(in_oklab,var(--accent)_24%,var(--surface))]'
                                    : 'bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))]',
                                isSelectedWeekStart && 'rounded-s-full',
                                isSelectedWeekEnd && 'rounded-e-full',
                              ],
                              !inSelectedWeek &&
                                inPreviewWeek && [
                                'text-foreground transform-none rounded-none opacity-100',
                                isHovered
                                  ? 'bg-[color-mix(in_oklab,var(--accent)_20%,var(--surface))]'
                                  : isPreviewWeekStart || isPreviewWeekEnd
                                    ? 'bg-[color-mix(in_oklab,var(--accent)_12%,var(--surface))]'
                                    : 'bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))]',
                                isPreviewWeekStart && 'rounded-s-full',
                                isPreviewWeekEnd && 'rounded-e-full',
                              ],
                              !inSelectedWeek &&
                                !inPreviewWeek &&
                                isTodayCell && [
                                'text-foreground font-bold',
                                isHovered ? 'bg-default' : 'bg-transparent',
                              ],
                            )
                          }
                          date={date}
                          onHoverEnd={() => handleCellHoverEnd(date)}
                          onHoverStart={() => handleCellHoverStart(date)}
                        >
                          {({ formattedDate, isToday }) => (
                            <>
                              <span className="relative z-[1]">{formattedDate}</span>
                              {isToday ? (
                                <span
                                  aria-hidden="true"
                                  className="bg-accent pointer-events-none absolute bottom-1 left-1/2 size-[3px] -translate-x-1/2 rounded-full"
                                />
                              ) : null}
                            </>
                          )}
                        </Calendar.Cell>
                      );
                    }}
                  </Calendar.GridBody>
                </Calendar.Grid>
                <Calendar.YearPickerGrid>
                  <Calendar.YearPickerGridBody>
                    {({ year }) => <Calendar.YearPickerCell year={year} />}
                  </Calendar.YearPickerGridBody>
                </Calendar.YearPickerGrid>
              </Calendar>

              <div
                aria-label="Полигоны с данными по неделям"
                className={cn(
                  'border-separator flex w-[72px] min-w-0 shrink-0 flex-col border-s ps-2',
                  isYearPickerOpen && 'hidden',
                )}
                role="group"
              >
                <div aria-hidden="true" className="h-10 shrink-0" />
                <div
                  className="text-muted flex h-6 shrink-0 items-center justify-center pb-2 text-[10px] leading-none font-semibold tracking-[0.03em] whitespace-nowrap uppercase"
                  title="Полигонов с данными / всего активных полигонов"
                >
                  Полигоны
                </div>
                <div className="flex flex-col pt-1">
                  {visibleWeeks.map((week) => {
                    const key = week.start.toString();
                    const count = weekPolygonCounts[key];
                    const isSelectedWeek =
                      selectedWeekStart !== null && week.start.compare(selectedWeekStart) === 0;
                    const isPreviewWeek =
                      hoveredWeekStart !== null && week.start.compare(hoveredWeekStart) === 0;
                    const showError =
                      !count && weekPolygonCountsError !== null && !weekPolygonCountsLoading;
                    const rangeLabel = `${formatShortCalendarDate(week.start)} — ${formatShortCalendarDate(week.end)}`;
                    const title = count
                      ? `Неделя ${rangeLabel}: ${count.filledPolygons} из ${count.totalPolygons} полигонов с данными`
                      : showError
                        ? `Неделя ${rangeLabel}: не удалось загрузить количество полигонов`
                        : `Неделя ${rangeLabel}: загрузка количества полигонов…`;

                    return (
                      <div
                        key={key}
                        aria-label={title}
                        className={cn(
                          'text-muted flex h-[calc((100cqw-72px-10px)/7)] shrink-0 items-center justify-center rounded-full font-mono text-[11px] leading-none whitespace-nowrap tabular-nums transition-colors duration-120',
                          isSelectedWeek &&
                            'bg-[color-mix(in_oklab,var(--accent)_16%,var(--surface))]',
                          !isSelectedWeek &&
                            isPreviewWeek &&
                            'bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))]',
                        )}
                        title={title}
                      >
                        {count ? (
                          <>
                            <span
                              className={
                                count.filledPolygons > 0
                                  ? 'text-foreground font-semibold'
                                  : 'text-muted font-medium'
                              }
                            >
                              {count.filledPolygons}
                            </span>
                            <span className="text-muted">/{count.totalPolygons}</span>
                          </>
                        ) : (
                          <span className="text-muted">{showError ? '—' : '…'}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border-separator mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
              <span className="text-muted text-[11px] leading-tight">
                Неделя целиком · Пт–Чт
              </span>
              <Button
                className="shrink-0"
                isDisabled={isDisabled || isCurrentWeekSelected}
                size="sm"
                type="button"
                variant="secondary"
                onPress={() => selectWeek(currentWeekStart)}
              >
                Текущая неделя
              </Button>
            </div>
          </I18nProvider>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
