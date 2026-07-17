'use client';

import { Button } from '@heroui/react';
import { Minus, Plus } from '@gravity-ui/icons';
import { cn } from '@/lib/utils';
import { GANTT_ZOOM_ORDER, GANTT_ZOOMS, type GanttZoom } from './ganttModel';

interface GanttToolbarProps {
  zoom: GanttZoom;
  scheduledCount: number;
  unscheduledCount: number;
  onZoomChange: (zoom: GanttZoom) => void;
  onScrollToToday: () => void;
}

/** Панель управления диаграммой: масштаб, «Сегодня», зум −/+. */
export function GanttToolbar({
  zoom,
  scheduledCount,
  unscheduledCount,
  onZoomChange,
  onScrollToToday,
}: GanttToolbarProps) {
  const zoomIndex = GANTT_ZOOM_ORDER.indexOf(zoom);

  const stepZoom = (delta: number) => {
    const next = GANTT_ZOOM_ORDER[zoomIndex + delta];
    if (next) onZoomChange(next);
  };

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
      <p className="border-border bg-surface text-foreground/80 rounded-lg border px-2.5 py-1 text-xs shadow-sm">
        Диаграмма · {scheduledCount}{' '}
        {scheduledCount === 1 ? 'задача' : scheduledCount >= 2 && scheduledCount <= 4 ? 'задачи' : 'задач'}
        {unscheduledCount > 0 ? ` · без срока: ${unscheduledCount}` : ''}
      </p>

      <div className="flex items-center gap-1.5">
        <div className="border-border bg-surface flex items-center overflow-hidden rounded-lg border shadow-sm">
          {GANTT_ZOOM_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onZoomChange(key)}
              className={cn(
                'px-2.5 py-1 text-xs transition-colors',
                key === zoom
                  ? 'bg-accent font-medium text-white'
                  : 'text-foreground/70 hover:bg-default/60 hover:text-foreground',
              )}
            >
              {GANTT_ZOOMS[key].label}
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          aria-label="Уменьшить масштаб"
          isDisabled={zoomIndex >= GANTT_ZOOM_ORDER.length - 1}
          onPress={() => stepZoom(1)}
        >
          <Minus className="size-3.5" />
        </Button>
        <Button size="sm" variant="secondary" onPress={onScrollToToday}>
          Сегодня
        </Button>
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          aria-label="Увеличить масштаб"
          isDisabled={zoomIndex <= 0}
          onPress={() => stepZoom(-1)}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
