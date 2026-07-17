'use client';

import { cn } from '@/lib/utils';
import {
  buildDayCells,
  buildMonthSegments,
  buildWeekCells,
  weekdayShort,
  type GanttRange,
  type GanttZoom,
} from './ganttModel';

interface GanttTimelineHeaderProps {
  domain: GanttRange;
  zoom: GanttZoom;
  pxPerDay: number;
  today: Date;
}

/** Шапка таймлайна: строка месяцев + строка дней/недель по масштабу. */
export function GanttTimelineHeader({ domain, zoom, pxPerDay, today }: GanttTimelineHeaderProps) {
  const months = buildMonthSegments(domain, today.getFullYear());
  const days = zoom === 'day' ? buildDayCells(domain, today) : null;
  const weeks = zoom === 'week' ? buildWeekCells(domain) : null;

  return (
    <div className="bg-surface flex h-full flex-col">
      {/* Месяцы */}
      <div className="border-border relative h-[22px] shrink-0 border-b">
        {months.map((seg) => (
          <div
            key={seg.key}
            className="border-border/60 text-muted absolute inset-y-0 truncate border-l px-1.5 text-[11px] leading-[21px] font-medium"
            style={{ left: seg.offsetDays * pxPerDay, width: seg.spanDays * pxPerDay }}
          >
            {seg.label}
          </div>
        ))}
      </div>

      {/* Дни / недели */}
      {days ? (
        <div className="relative h-[29px] shrink-0">
          {days.map((cell) => (
            <div
              key={cell.key}
              className={cn(
                'border-border/40 absolute inset-y-0 flex flex-col items-center justify-center border-l leading-none',
                cell.weekend && 'bg-default/30',
                cell.isToday && 'bg-danger/10',
              )}
              style={{ left: cell.offsetDays * pxPerDay, width: pxPerDay }}
            >
              <span
                className={cn(
                  'text-[11px] font-medium',
                  cell.isToday ? 'text-danger' : cell.weekend ? 'text-muted' : 'text-foreground',
                )}
              >
                {cell.date.getDate()}
              </span>
              <span className="text-muted mt-0.5 text-[9px] uppercase">
                {weekdayShort(cell.date)}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {weeks ? (
        <div className="relative h-[29px] shrink-0">
          {weeks.map((cell) => (
            <div
              key={cell.key}
              className="border-border/40 text-muted absolute inset-y-0 truncate border-l px-1.5 text-[11px] leading-[28px]"
              style={{ left: cell.offsetDays * pxPerDay, width: cell.spanDays * pxPerDay }}
            >
              {cell.label}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
