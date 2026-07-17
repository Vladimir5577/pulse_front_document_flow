'use client';

import { Check, ChevronDown, ChevronRight } from '@gravity-ui/icons';
import { useIsMobile } from '@heroui/use-is-mobile';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AvatarWithNameLetters } from '@/components/AvatarWithNameLetters';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { updateBoardCard } from '@/redux/projects/projectsThunkCards';
import { filterKanbanItems } from '@/features/Projects/utils/filterKanbanItems';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { EditDialog } from '../Kanban/KanbanCard/EditDialog';
import { GanttBar } from './GanttBar';
import { GanttTimelineHeader } from './GanttTimelineHeader';
import { GanttToolbar } from './GanttToolbar';
import {
  buildDayCells,
  buildMonthSegments,
  buildWeekCells,
  buildGanttGroups,
  computeGanttDomain,
  diffDays,
  flattenGanttRows,
  formatRangeLabel,
  GANTT_GROUP_ROW_HEIGHT,
  GANTT_HEADER_HEIGHT,
  GANTT_LEFT_WIDTH,
  GANTT_ROW_HEIGHT,
  GANTT_ZOOMS,
  pluralDays,
  rangeDurationDays,
  startOfDay,
  UNSCHEDULED_GROUP_KEY,
  workingDaysInclusive,
  type GanttRow,
  type GanttZoom,
} from './ganttModel';

const TASK_SEARCH_PARAM = 'task';

/** Диаграмма Ганта по задачам текущей доски проекта. */
export function GanttView() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();

  const boardData = useAppSelector((state) => state.projects.boardView.data);
  const loading = useAppSelector((state) => state.projects.boardView.loading);
  const error = useAppSelector((state) => state.projects.boardView.error);
  const onlyMyTasks = useAppSelector((state) => state.projects.boardView.filters.onlyMyTasks);
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);

  const [zoom, setZoom] = useState<GanttZoom>('week');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const didInitialScrollRef = useRef(false);

  const today = useMemo(() => startOfDay(new Date()), []);
  const pxPerDay = GANTT_ZOOMS[zoom].pxPerDay;
  const leftWidth = isMobile ? 288 : GANTT_LEFT_WIDTH;
  const canEditDates = isActionAllowed('card_edit', memberRole);

  const visibleItems = useMemo(
    () => filterKanbanItems(boardData?.items ?? [], onlyMyTasks, currentUserId),
    [boardData?.items, currentUserId, onlyMyTasks],
  );

  const groups = useMemo(
    () => buildGanttGroups(boardData?.columns ?? [], visibleItems, today),
    [boardData?.columns, visibleItems, today],
  );

  const domain = useMemo(() => computeGanttDomain(groups, today), [groups, today]);
  const rows = useMemo(() => flattenGanttRows(groups, collapsed), [groups, collapsed]);

  const totalDays = diffDays(domain.start, domain.end) + 1;
  const timelineWidth = totalDays * pxPerDay;
  const todayOffsetPx = (diffDays(domain.start, today) + 0.5) * pxPerDay;

  const scheduledCount = useMemo(
    () => groups.reduce((acc, g) => (g.key === UNSCHEDULED_GROUP_KEY ? acc : acc + g.tasks.length), 0),
    [groups],
  );
  const unscheduledCount = useMemo(
    () => groups.find((g) => g.key === UNSCHEDULED_GROUP_KEY)?.tasks.length ?? 0,
    [groups],
  );

  // Линии сетки и подсветка выходных — по масштабу.
  const gridCells = useMemo(() => {
    if (zoom === 'day') {
      return buildDayCells(domain, today).map((c) => ({
        key: c.key,
        left: c.offsetDays * pxPerDay,
        width: pxPerDay,
        weekend: c.weekend,
      }));
    }
    if (zoom === 'week') {
      return buildWeekCells(domain).map((c) => ({
        key: c.key,
        left: c.offsetDays * pxPerDay,
        width: c.spanDays * pxPerDay,
        weekend: false,
      }));
    }
    return buildMonthSegments(domain, today.getFullYear()).map((c) => ({
      key: c.key,
      left: c.offsetDays * pxPerDay,
      width: c.spanDays * pxPerDay,
      weekend: false,
    }));
  }, [domain, pxPerDay, today, zoom]);

  const scrollToToday = useCallback(
    (smooth: boolean) => {
      const el = scrollRef.current;
      if (!el) return;
      const target = Math.max(0, todayOffsetPx + leftWidth - el.clientWidth / 2);
      el.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
    },
    [leftWidth, todayOffsetPx],
  );

  useEffect(() => {
    didInitialScrollRef.current = false;
  }, [boardData?.id]);

  useEffect(() => {
    if (didInitialScrollRef.current || loading || !boardData) return;
    didInitialScrollRef.current = true;
    // После первого рендера — отцентрировать «сегодня» без анимации.
    requestAnimationFrame(() => scrollToToday(false));
  }, [boardData, loading, scrollToToday]);

  const toggleGroup = useCallback((key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const openCard = useCallback(
    (cardId: number) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(TASK_SEARCH_PARAM, String(cardId));
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  /** Сдвиг дедлайна карточки на N дней (drag по таймлайну). */
  const shiftCardDueDate = useCallback(
    (cardId: number, deltaDays: number) => {
      const card = boardData?.items.find((item) => item.id === cardId);
      if (!card?.dueDate) return;
      const next = new Date(card.dueDate);
      if (Number.isNaN(next.getTime())) return;
      next.setDate(next.getDate() + deltaDays);
      void (async () => {
        try {
          await dispatch(updateBoardCard(cardId, { dueDate: next.toISOString() }));
        } catch {
          // Ошибка показана toast'ом в apiFetch.
        }
      })();
    },
    [boardData?.items, dispatch],
  );

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-2 md:px-6">
        <div className="bg-default/40 h-7 w-64 animate-pulse rounded-lg" />
        <div className="border-border flex-1 animate-pulse rounded-xl border p-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-default/30 mb-2 h-8 animate-pulse rounded-md" style={{ width: `${88 - i * 6}%` }} />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <p className="text-muted p-4 px-2 text-sm md:px-6">{error}</p>;
  }

  if (!boardData || boardData.columns.length === 0) {
    return (
      <p className="text-muted p-4 px-2 text-sm md:px-6">
        На доске пока нет колонок — нечего показать на таймлайне.
      </p>
    );
  }

  const renderLeftCell = (row: GanttRow) => {
    if (row.kind === 'group') {
      const { group } = row;
      const isCollapsed = !!collapsed[group.key];
      return (
        <button
          type="button"
          onClick={() => toggleGroup(group.key)}
          className="hover:bg-default/20 flex h-full w-full items-center gap-1.5 px-2 text-left"
        >
          {isCollapsed ? (
            <ChevronRight className="text-muted size-3.5 shrink-0" />
          ) : (
            <ChevronDown className="text-muted size-3.5 shrink-0" />
          )}
          <span
            className="size-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: group.color }}
          />
          <span className="truncate text-[13px] font-semibold">{group.title}</span>
          <span className="text-muted shrink-0 text-xs">({group.tasks.length})</span>
        </button>
      );
    }

    const { card, range, overdue } = row;
    const completed = card.completedAt != null;
    const assignee = card.assignees[0];

    return (
      <button
        type="button"
        onClick={() => openCard(card.id)}
        className="hover:bg-default/20 grid h-full w-full grid-cols-[minmax(0,1fr)_28px] items-center gap-1 px-2 text-left md:grid-cols-[minmax(0,1fr)_30px_150px_70px]"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            className={cn(
              'flex size-[15px] shrink-0 items-center justify-center rounded-full border',
              completed
                ? 'border-transparent bg-success text-white'
                : overdue
                  ? 'border-danger'
                  : 'border-muted/60',
            )}
          >
            {completed ? <Check className="size-2.5" /> : null}
          </span>
          <span
            className={cn(
              'truncate text-[13px]',
              completed && 'text-muted line-through',
              !range && 'text-muted',
            )}
            title={card.title}
          >
            {card.title}
          </span>
        </span>

        <span className="hidden justify-center md:flex">
          {assignee ? (
            <AvatarWithNameLetters name={assignee.name} avatarUrl={assignee.avatarUrl} size="sm" />
          ) : (
            <span className="text-muted text-xs">—</span>
          )}
        </span>

        <span
          className={cn(
            'hidden truncate text-xs md:block',
            overdue ? 'text-danger font-medium' : 'text-muted',
          )}
        >
          {range ? formatRangeLabel(range) : '—'}
        </span>

        <span className="text-muted hidden text-right text-xs md:block">
          {range ? pluralDays(workingDaysInclusive(range.start, range.end)) : '—'}
        </span>
      </button>
    );
  };

  const renderRightCell = (row: GanttRow) => {
    if (row.kind === 'group') {
      const { group } = row;
      if (!group.range) return null;
      const left = diffDays(domain.start, group.range.start) * pxPerDay;
      const width = rangeDurationDays(group.range) * pxPerDay;
      return (
        <div
          className="absolute top-1/2 h-[9px] -translate-y-1/2 rounded-full opacity-80"
          style={{ left, width: Math.max(width, 6), backgroundColor: group.color }}
          title={`${group.title}: ${formatRangeLabel(group.range)}`}
        />
      );
    }

    if (!row.range) return null;
    const { card, range, overdue } = row;
    const left = diffDays(domain.start, range.start) * pxPerDay;
    const width = rangeDurationDays(range) * pxPerDay;

    const columnColor =
      groups.find((g) => g.tasks.some((t) => t.card.id === card.id))?.color ??
      'var(--color-accent)';

    return (
      <GanttBar
        cardId={card.id}
        title={card.title}
        range={range}
        color={columnColor}
        completed={card.completedAt != null}
        overdue={overdue}
        leftPx={left}
        widthPx={width}
        canEdit={canEditDates}
        onOpen={openCard}
        onShift={shiftCardDueDate}
      />
    );
  };

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-2 md:px-6">
        <GanttToolbar
          zoom={zoom}
          scheduledCount={scheduledCount}
          unscheduledCount={unscheduledCount}
          onZoomChange={setZoom}
          onScrollToToday={() => scrollToToday(true)}
        />

        <div
          ref={scrollRef}
          className="app-scrollbar-bold border-border bg-surface min-h-0 flex-1 overflow-auto rounded-xl border"
        >
          <div style={{ width: leftWidth + timelineWidth, minWidth: '100%' }}>
            {/* Шапка: левая таблица + месяцы/дни */}
            <div
              className="border-border bg-surface sticky top-0 z-30 flex border-b"
              style={{ height: GANTT_HEADER_HEIGHT }}
            >
              <div
                className="border-border bg-surface sticky left-0 z-40 grid shrink-0 grid-cols-[minmax(0,1fr)_28px] items-center gap-1 border-r px-2 md:grid-cols-[minmax(0,1fr)_30px_150px_70px]"
                style={{ width: leftWidth }}
              >
                <span className="text-muted text-[11px] font-semibold tracking-wide uppercase">
                  Название
                </span>
                <span className="text-muted hidden text-center text-[11px] font-semibold tracking-wide uppercase md:block">
                  Исп.
                </span>
                <span className="text-muted hidden text-[11px] font-semibold tracking-wide uppercase md:block">
                  Диапазон дат
                </span>
                <span className="text-muted hidden text-right text-[11px] font-semibold tracking-wide uppercase md:block">
                  Раб. дней
                </span>
              </div>
              <div className="min-w-0 flex-1" style={{ width: timelineWidth }}>
                <GanttTimelineHeader domain={domain} zoom={zoom} pxPerDay={pxPerDay} today={today} />
              </div>
            </div>

            {/* Тело: строки + сетка + линия сегодня */}
            <div className="relative">
              {/* Сетка и выходные */}
              <div
                className="pointer-events-none absolute inset-y-0 z-0"
                style={{ left: leftWidth, width: timelineWidth }}
              >
                {gridCells.map((cell) => (
                  <div key={cell.key}>
                    {cell.weekend ? (
                      <div
                        className="bg-default/20 absolute inset-y-0"
                        style={{ left: cell.left, width: cell.width }}
                      />
                    ) : null}
                    <div
                      className="border-border/40 absolute inset-y-0 border-l"
                      style={{ left: cell.left }}
                    />
                  </div>
                ))}
                {/* Линия «сегодня» */}
                <div
                  className="bg-danger absolute inset-y-0 w-[2px]"
                  style={{ left: todayOffsetPx - 1 }}
                >
                  <span className="bg-danger absolute -top-0 left-1/2 size-2 -translate-x-1/2 rounded-full" />
                </div>
              </div>

              {rows.map((row) => {
                const isGroup = row.kind === 'group';
                const height = isGroup ? GANTT_GROUP_ROW_HEIGHT : GANTT_ROW_HEIGHT;
                const tint =
                  isGroup && row.kind === 'group'
                    ? `color-mix(in oklch, ${row.group.color} 7%, transparent)`
                    : undefined;

                return (
                  <div
                    key={row.id}
                    className="border-border/50 relative z-[1] flex border-b"
                    style={{ height, backgroundColor: tint }}
                  >
                    <div
                      className="border-border bg-surface sticky left-0 z-20 shrink-0 border-r"
                      style={{ width: leftWidth }}
                    >
                      {renderLeftCell(row)}
                    </div>
                    <div className="relative min-w-0 flex-1" style={{ width: timelineWidth }}>
                      {renderRightCell(row)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <EditDialog />
    </>
  );
}
