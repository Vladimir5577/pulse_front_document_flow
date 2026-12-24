'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Chip, Label, Surface } from '@heroui/react';
import { cn, formatDayMonthHumanized } from '@/lib/utils';

export type RangeSliderLabelMapItem = {
  value: number;
  isoDate: string;
};

type Props = {
  min?: number;
  max?: number;
  step?: number;
  maxSpan?: number;
  maxSpanHint?: string;
  labelsMap?: RangeSliderLabelMapItem[];
  value?: [number, number];
  defaultRange?: [number, number];
  onChange?: (value: [number, number]) => void;
  label?: string;
  hideHeader?: boolean;
  className?: string;
};

function snapValueToLabel(value: number, labels: RangeSliderLabelMapItem[]): number {
  if (!labels.length) {
    return value;
  }

  let closest = labels[0]!.value;
  let minDiff = Math.abs(value - closest);

  for (const item of labels) {
    const diff = Math.abs(value - item.value);
    if (diff < minDiff) {
      minDiff = diff;
      closest = item.value;
    }
  }

  return closest;
}

function snapRangeToLabels(
  range: [number, number],
  labels: RangeSliderLabelMapItem[],
): [number, number] {
  const start = snapValueToLabel(range[0], labels);
  let end = snapValueToLabel(range[1], labels);

  if (end < start) {
    end = start;
  }

  return [start, end];
}

function areRangesEqual(a: [number, number], b: [number, number]): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function RangeSliderThumb({
  leftPercent,
  isDragging,
  onPointerDown,
}: {
  leftPercent: number;
  isDragging: boolean;
  onPointerDown: (event: React.PointerEvent) => void;
}) {
  return (
    <button
      type="button"
      aria-hidden
      className={cn(
        'absolute top-1/2 z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full bg-accent no-highlight transition-[transform,box-shadow] duration-150 ease-out motion-reduce:transition-none',
        isDragging
          ? 'cursor-grabbing scale-[0.95] motion-reduce:scale-100'
          : 'cursor-default hover:cursor-grab active:cursor-grabbing',
      )}
      style={{ left: `${leftPercent}%` }}
      onPointerDown={onPointerDown}
    >
      <span className="relative z-10 h-6 w-6 rounded-full bg-accent-foreground shadow-[var(--shadow-field,0_1px_2px_rgba(0,0,0,0.12))]" />
    </button>
  );
}

export default function RangeSlider({
  min = 0,
  max = 100,
  step = 1,
  maxSpan,
  maxSpanHint,
  labelsMap,
  value,
  defaultRange = [20, 60],
  onChange,
  label = 'Диапазон',
  hideHeader = false,
  className,
}: Props) {
  const sortedLabels = useMemo(
    () => [...(labelsMap ?? [])].sort((a, b) => a.value - b.value),
    [labelsMap],
  );

  const isoByValue = useMemo(
    () => new Map(sortedLabels.map((item) => [item.value, item.isoDate])),
    [sortedLabels],
  );

  const resolvedMin = sortedLabels.length > 0 ? sortedLabels[0]!.value : min;
  const resolvedMax = sortedLabels.length > 0 ? sortedLabels[sortedLabels.length - 1]!.value : max;
  const resolvedDefaultRange = useMemo((): [number, number] => {
    const snapped: [number, number] =
      sortedLabels.length > 0 ? snapRangeToLabels(defaultRange, sortedLabels) : defaultRange;

    if (maxSpan === undefined || maxSpan <= 0) {
      return snapped;
    }

    if (sortedLabels.length > 1) {
      const startIndex = sortedLabels.findIndex((item) => item.value === snapped[0]);
      const endIndex = sortedLabels.findIndex((item) => item.value === snapped[1]);
      if (startIndex >= 0 && endIndex >= 0 && endIndex - startIndex > maxSpan) {
        const clampedStartIndex = Math.max(0, endIndex - maxSpan);
        return [sortedLabels[clampedStartIndex]!.value, snapped[1]];
      }
      return snapped;
    }

    if (snapped[1] - snapped[0] > maxSpan) {
      return [Math.max(resolvedMin, snapped[1] - maxSpan), snapped[1]];
    }

    return snapped;
  }, [defaultRange, maxSpan, resolvedMin, sortedLabels]);

  const formatValue = (numericValue: number) => {
    const iso = isoByValue.get(numericValue);
    return iso ? formatDayMonthHumanized(iso) : String(numericValue);
  };

  const formatEndValue = (numericValue: number) => {
    const iso = isoByValue.get(numericValue);
    if (!iso) {
      return String(numericValue);
    }
    const date = new Date(iso);
    date.setDate(date.getDate() - 1);
    return formatDayMonthHumanized(date.toISOString());
  };

  const valueToPercent = (numericValue: number) => {
    if (sortedLabels.length > 1) {
      const index = sortedLabels.findIndex((item) => item.value === numericValue);
      if (index >= 0) {
        return (index / (sortedLabels.length - 1)) * 100;
      }
    }

    const range = resolvedMax - resolvedMin;
    return range > 0 ? ((numericValue - resolvedMin) / range) * 100 : 0;
  };
  const percentToValue = (percentValue: number) => {
    const boundedPercent = Math.min(100, Math.max(0, percentValue));

    if (sortedLabels.length > 1) {
      const index = Math.round((boundedPercent / 100) * (sortedLabels.length - 1));
      return sortedLabels[index]!.value;
    }

    return resolvedMin + (boundedPercent / 100) * (resolvedMax - resolvedMin);
  };

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<[number, number]>(resolvedDefaultRange);
  const [dragPreview, setDragPreview] = useState<[number, number] | null>(null);
  const committedValue = isControlled ? value : internalValue;
  const values = dragPreview ?? committedValue;
  const lastNotifiedRangeRef = useRef<[number, number]>(resolvedDefaultRange);
  const dragValuesRef = useRef<[number, number]>(resolvedDefaultRange);
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<'left' | 'right' | 'middle' | null>(null);
  const dragStartX = useRef(0);
  const dragStartValues = useRef<[number, number]>(values);
  const middleTapCandidateRef = useRef(false);
  const middleTapStartXRef = useRef(0);
  const range = resolvedMax - resolvedMin;

  const percent = useMemo(
    () => ({
      left: valueToPercent(values[0]),
      right: valueToPercent(values[1]),
    }),
    // eslint-disable-next-line
    [values, sortedLabels, resolvedMin, resolvedMax],
  );

  const normalizeRange = (next: [number, number]): [number, number] =>
    sortedLabels.length > 0 ? snapRangeToLabels(next, sortedLabels) : next;

  const applyVisualValues = (next: [number, number]) => {
    const normalized = normalizeRange(next);
    dragValuesRef.current = normalized;

    if (isControlled) {
      setDragPreview(normalized);
      return;
    }

    setInternalValue((prev) => (areRangesEqual(prev, normalized) ? prev : normalized));
  };

  const commitChange = (next: [number, number]) => {
    const normalized = normalizeRange(next);
    setDragPreview(null);

    if (areRangesEqual(normalized, lastNotifiedRangeRef.current)) {
      return;
    }

    lastNotifiedRangeRef.current = normalized;

    if (!isControlled) {
      setInternalValue(normalized);
    }

    onChange?.(normalized);
  };

  useEffect(() => {
    if (isControlled && value !== undefined) {
      lastNotifiedRangeRef.current = value;
      dragValuesRef.current = value;
    }
  }, [isControlled, value]);

  const clamp = (v: number) => {
    const stepped = Math.round(v / step) * step;
    const bounded = Math.min(resolvedMax, Math.max(resolvedMin, stepped));
    return sortedLabels.length > 0 ? snapValueToLabel(bounded, sortedLabels) : bounded;
  };

  const clampStartForMaxSpan = (startVal: number, endVal: number): number => {
    if (maxSpan === undefined || maxSpan <= 0) {
      return startVal;
    }

    if (sortedLabels.length > 1) {
      const startIndex = sortedLabels.findIndex((item) => item.value === startVal);
      const endIndex = sortedLabels.findIndex((item) => item.value === endVal);
      if (startIndex >= 0 && endIndex >= 0) {
        const minAllowedIndex = Math.max(0, endIndex - maxSpan);
        if (startIndex < minAllowedIndex) {
          return sortedLabels[minAllowedIndex]!.value;
        }
      }
      return startVal;
    }

    return endVal - startVal > maxSpan ? clamp(endVal - maxSpan) : startVal;
  };

  const clampEndForMaxSpan = (startVal: number, endVal: number): number => {
    if (maxSpan === undefined || maxSpan <= 0) {
      return endVal;
    }

    if (sortedLabels.length > 1) {
      const startIndex = sortedLabels.findIndex((item) => item.value === startVal);
      const endIndex = sortedLabels.findIndex((item) => item.value === endVal);
      if (startIndex >= 0 && endIndex >= 0) {
        const maxAllowedIndex = Math.min(sortedLabels.length - 1, startIndex + maxSpan);
        if (endIndex > maxAllowedIndex) {
          return sortedLabels[maxAllowedIndex]!.value;
        }
      }
      return endVal;
    }

    return endVal - startVal > maxSpan ? clamp(startVal + maxSpan) : endVal;
  };

  const getAdjacentValue = (current: number, direction: 'prev' | 'next') => {
    if (sortedLabels.length > 1) {
      const snappedCurrent = snapValueToLabel(current, sortedLabels);
      const index = sortedLabels.findIndex((item) => item.value === snappedCurrent);
      if (index < 0) {
        return snappedCurrent;
      }

      if (direction === 'prev') {
        return index > 0 ? sortedLabels[index - 1]!.value : snappedCurrent;
      }

      return index < sortedLabels.length - 1 ? sortedLabels[index + 1]!.value : snappedCurrent;
    }

    const delta = direction === 'prev' ? -step : step;
    return clamp(current + delta);
  };

  const applyTrackClick = (clientX: number, allowShrinkInside: boolean) => {
    if (!trackRef.current) {
      return;
    }

    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) {
      return;
    }

    const clickPercent = ((clientX - rect.left) / rect.width) * 100;
    const clickedValue = clamp(percentToValue(clickPercent));
    const [start, end] = values;

    if (clickedValue < start) {
      const nextStart = clampStartForMaxSpan(clickedValue, end);
      if (nextStart < end) {
        commitChange([nextStart, end]);
      }
      return;
    }

    if (clickedValue > end) {
      const nextEnd = clampEndForMaxSpan(start, clickedValue);
      if (nextEnd > start) {
        commitChange([start, nextEnd]);
      }
      return;
    }

    if (!allowShrinkInside || clickedValue === start || clickedValue === end) {
      return;
    }

    const distanceToLeft = Math.abs(clickedValue - start);
    const distanceToRight = Math.abs(end - clickedValue);

    if (distanceToLeft <= distanceToRight) {
      const nextStart = clickedValue >= end ? getAdjacentValue(end, 'prev') : clickedValue;
      if (nextStart < end) {
        commitChange([nextStart, end]);
      }
      return;
    }

    const nextEnd = clickedValue <= start ? getAdjacentValue(start, 'next') : clickedValue;
    if (nextEnd > start) {
      commitChange([start, nextEnd]);
    }
  };

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (!dragging || !trackRef.current) return;

      const rect = trackRef.current.getBoundingClientRect();
      const deltaPx = e.clientX - dragStartX.current;
      const deltaValue = (deltaPx / rect.width) * range;

      let [start, end] = dragStartValues.current;

      if (dragging === 'middle') {
        if (Math.abs(e.clientX - middleTapStartXRef.current) > 4) {
          middleTapCandidateRef.current = false;
        }

        if (sortedLabels.length > 1) {
          const startIndex = sortedLabels.findIndex((item) => item.value === start);
          const endIndex = sortedLabels.findIndex((item) => item.value === end);

          if (startIndex >= 0 && endIndex >= 0) {
            const indexWidth = endIndex - startIndex;
            const deltaIndex = (deltaPx / rect.width) * (sortedLabels.length - 1);
            let newStartIndex = Math.round(startIndex + deltaIndex);
            newStartIndex = Math.max(0, Math.min(newStartIndex, sortedLabels.length - 1 - indexWidth));
            const newEndIndex = newStartIndex + indexWidth;

            start = sortedLabels[newStartIndex]!.value;
            end = sortedLabels[newEndIndex]!.value;
          }
        } else {
          const width = end - start;
          start = clamp(start + deltaValue);
          end = clamp(start + width);

          if (end > resolvedMax) {
            end = resolvedMax;
            start = clamp(resolvedMax - width);
          }

          if (start < resolvedMin) {
            start = resolvedMin;
            end = clamp(resolvedMin + width);
          }
        }
      }

      if (dragging === 'left') {
        start = clamp(start + deltaValue);
        if (start >= end) {
          const startIndex = sortedLabels.findIndex((item) => item.value === end);
          if (sortedLabels.length > 1 && startIndex > 0) {
            start = sortedLabels[startIndex - 1]!.value;
          } else {
            start = clamp(end - step);
          }
        }
        start = clampStartForMaxSpan(start, end);
      }

      if (dragging === 'right') {
        end = clamp(end + deltaValue);
        if (end <= start) {
          const startIndex = sortedLabels.findIndex((item) => item.value === start);
          if (sortedLabels.length > 1 && startIndex >= 0 && startIndex < sortedLabels.length - 1) {
            end = sortedLabels[startIndex + 1]!.value;
          } else {
            end = clamp(start + step);
          }
        }
        end = clampEndForMaxSpan(start, end);
      }

      applyVisualValues([start, end]);
    };

    const handleUp = (e: PointerEvent) => {
      if (dragging === 'middle' && middleTapCandidateRef.current) {
        applyTrackClick(e.clientX, true);
      } else if (dragging) {
        commitChange(dragValuesRef.current);
      }

      middleTapCandidateRef.current = false;
      setDragging(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
    // eslint-disable-next-line
  }, [dragging, maxSpan, range, resolvedMax, resolvedMin, sortedLabels, step]);

  const startDrag = (type: 'left' | 'right' | 'middle', e: React.PointerEvent) => {
    e.preventDefault();
    dragStartX.current = e.clientX;
    dragStartValues.current = values;
    dragValuesRef.current = values;
    middleTapCandidateRef.current = type === 'middle';
    middleTapStartXRef.current = e.clientX;
    setDragging(type);
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !trackRef.current) {
      return;
    }

    applyTrackClick(e.clientX, true);
  };

  return (
    <Surface
      variant="transparent"
      className={cn(
        'grid w-full min-w-full md:min-w-[400px] max-w-xl gap-2 bg-transparent',
        hideHeader && 'pt-1.5',
        className,
      )}
    >
      {!hideHeader ? (
        <div className="grid grid-cols-[1fr_auto] items-center gap-2 mb-4">
          <Label className="font-bold text-xl text-foreground">{label}</Label>
          <Chip size="sm" variant="soft" className="font-bold bg-transparent text-xl" color="default">
            {formatValue(values[0])} — {formatEndValue(values[1])}
          </Chip>
        </div>
      ) : null}

      <div
        ref={trackRef}
        className="relative h-5 w-full touch-none rounded-xl border-x-4 border-x-transparent bg-border"
        onPointerDown={handleTrackPointerDown}
      >
        <div
          className="absolute top-0 h-full rounded-xl bg-accent"
          style={{
            left: `${percent.left}%`,
            width: `${percent.right - percent.left}%`,
          }}
          onPointerDown={(e) => startDrag('middle', e)}
        />

        <RangeSliderThumb
          leftPercent={percent.left}
          isDragging={dragging === 'left'}
          onPointerDown={(e) => startDrag('left', e)}
        />
        <RangeSliderThumb
          leftPercent={percent.right}
          isDragging={dragging === 'right'}
          onPointerDown={(e) => startDrag('right', e)}
        />
      </div>

      <div className="flex justify-between text-xs text-muted">
        <span>{formatValue(resolvedMin)}</span>
        {maxSpanHint ? <span>{maxSpanHint}</span> : null}
        <span>{formatEndValue(resolvedMax)}</span>
      </div>
    </Surface>
  );
}
