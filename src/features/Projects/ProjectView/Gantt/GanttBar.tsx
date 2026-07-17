'use client';

import { Check } from '@gravity-ui/icons';
import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  addDays,
  formatDayMonth,
  rangeDurationDays,
  type GanttRange,
} from './ganttModel';

interface GanttBarProps {
  cardId: number;
  title: string;
  range: GanttRange;
  color: string;
  completed: boolean;
  overdue: boolean;
  /** Смещение начала домена в днях от range.start считается снаружи. */
  leftPx: number;
  widthPx: number;
  canEdit: boolean;
  onOpen: (cardId: number) => void;
  onShift: (cardId: number, deltaDays: number) => void;
}

const MIN_DRAG_PX = 4;

/**
 * Бар задачи на таймлайне. Перетаскивание (или растягивание за правую кромку)
 * сдвигает `dueDate` — единственное редактируемое срок-поле карточки.
 */
export function GanttBar({
  cardId,
  title,
  range,
  color,
  completed,
  overdue,
  leftPx,
  widthPx,
  canEdit,
  onOpen,
  onShift,
}: GanttBarProps) {
  const [dragDeltaPx, setDragDeltaPx] = useState<number | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number } | null>(null);

  const durationDays = rangeDurationDays(range);
  const previewDeltaDays =
    dragDeltaPx != null ? Math.round(dragDeltaPx / Math.max(widthPx / durationDays, 1)) : 0;
  const previewEnd = addDays(range.end, previewDeltaDays);
  const isDragging = dragDeltaPx != null && Math.abs(dragDeltaPx) >= MIN_DRAG_PX;

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!canEdit || event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragDeltaPx(0);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setDragDeltaPx(event.clientX - drag.startX);
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;

    const deltaPx = event.clientX - drag.startX;
    setDragDeltaPx(null);

    if (Math.abs(deltaPx) < MIN_DRAG_PX) {
      onOpen(cardId);
      return;
    }

    const pxPerDay = widthPx / durationDays;
    const deltaDays = Math.round(deltaPx / Math.max(pxPerDay, 1));
    if (deltaDays !== 0) {
      onShift(cardId, deltaDays);
    }
  };

  const barColor = completed
    ? 'var(--color-success)'
    : overdue
      ? 'var(--color-danger)'
      : color;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${title}, срок: ${formatDayMonth(range.end)}`}
      title={`${title}\n${formatDayMonth(range.start)} — ${formatDayMonth(range.end)}`}
      className={cn(
        'group absolute top-1/2 flex h-[18px] -translate-y-1/2 items-center rounded-full shadow-sm',
        'transition-[box-shadow,opacity] hover:shadow-md hover:brightness-105',
        canEdit ? 'cursor-grab touch-none active:cursor-grabbing' : 'cursor-pointer',
        isDragging && 'z-30 opacity-90 shadow-lg',
      )}
      style={{
        left: leftPx,
        width: Math.max(widthPx, 8),
        backgroundColor: barColor,
        transform: isDragging ? `translate(${dragDeltaPx}px, -50%)` : 'translate(0, -50%)',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragDeltaPx(null);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(cardId);
        }
      }}
    >
      {completed && widthPx >= 26 ? (
        <Check className="ml-1.5 size-3 shrink-0 text-white" />
      ) : null}

      {/* Кромка справа — визуальный affordance ресайза (тот же сдвиг dueDate). */}
      {canEdit ? (
        <span className="pointer-events-none absolute inset-y-0 right-0 w-2 rounded-r-full bg-black/15 opacity-0 transition-opacity group-hover:opacity-100" />
      ) : null}

      {isDragging ? (
        <span className="absolute -top-7 left-1/2 z-40 -translate-x-1/2 rounded-md bg-foreground px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-background shadow-md">
          {formatDayMonth(previewEnd)}
        </span>
      ) : null}
    </div>
  );
}
