'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Chip, Label, Surface } from '@heroui/react';
import { cn } from '@/lib/utils';

export type RangeSliderLabelMapItem = {
  value: number;
  label: string;
};

type Props = {
  min?: number;
  max?: number;
  step?: number;
  labelsMap?: RangeSliderLabelMapItem[];
  value?: [number, number];
  defaultRange?: [number, number];
  onChange?: (value: [number, number]) => void;
  label?: string;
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
  onMouseDown,
}: {
  leftPercent: number;
  isDragging: boolean;
  onMouseDown: (event: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      aria-hidden
      className={cn(
        'absolute top-1/2 z-10 flex h-5 w-[calc(1.5rem+0.25rem)] -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-xl bg-accent no-highlight transition-[transform,box-shadow] duration-150 ease-out active:cursor-grabbing motion-reduce:transition-none',
        isDragging && 'scale-[0.9] motion-reduce:scale-100',
      )}
      style={{ left: `${leftPercent}%` }}
      onMouseDown={onMouseDown}
    >
      <span className="relative z-10 h-4 w-6 rounded-lg bg-accent-foreground shadow-[var(--shadow-field,0_1px_2px_rgba(0,0,0,0.12))]" />
    </button>
  );
}

export default function RangeSlider({
  min = 0,
  max = 100,
  step = 1,
  labelsMap,
  value,
  defaultRange = [20, 60],
  onChange,
  label = 'Диапазон',
  className,
}: Props) {
  const sortedLabels = useMemo(
    () => [...(labelsMap ?? [])].sort((a, b) => a.value - b.value),
    [labelsMap],
  );

  const labelByValue = useMemo(
    () => new Map(sortedLabels.map((item) => [item.value, item.label])),
    [sortedLabels],
  );

  const resolvedMin = sortedLabels.length > 0 ? sortedLabels[0]!.value : min;
  const resolvedMax = sortedLabels.length > 0 ? sortedLabels[sortedLabels.length - 1]!.value : max;
  const resolvedDefaultRange = useMemo(
    () => (sortedLabels.length > 0 ? snapRangeToLabels(defaultRange, sortedLabels) : defaultRange),
    [defaultRange, sortedLabels],
  );

  const formatValue = (numericValue: number) =>
    labelByValue.get(numericValue) ?? String(numericValue);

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

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      if (!dragging || !trackRef.current) return;

      const rect = trackRef.current.getBoundingClientRect();
      const deltaPx = e.clientX - dragStartX.current;
      const deltaValue = (deltaPx / rect.width) * range;

      let [start, end] = dragStartValues.current;

      if (dragging === 'middle') {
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
      }

      applyVisualValues([start, end]);
    };

    const handleUp = () => {
      if (dragging) {
        commitChange(dragValuesRef.current);
      }
      setDragging(null);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);

    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
    // eslint-disable-next-line
  }, [dragging, range, resolvedMax, resolvedMin, sortedLabels, step]);

  const startDrag = (type: 'left' | 'right' | 'middle', e: React.MouseEvent) => {
    e.preventDefault();
    dragStartX.current = e.clientX;
    dragStartValues.current = values;
    dragValuesRef.current = values;
    setDragging(type);
  };

  return (
    <Surface
      variant="secondary"
      className={cn(
        'grid w-full min-w-[400px] max-w-xl gap-2 bg-transparent',
        className,
      )}
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-2">
        <Label className="text-sm font-medium text-foreground">{label}</Label>
        <Chip size="sm" variant="soft" className="bg-transparent" color="default">
          {formatValue(values[0])} — {formatValue(values[1])}
        </Chip>
      </div>

      <div
        ref={trackRef}
        className="relative h-5 w-full rounded-xl border-x-[0.75rem] border-x-transparent bg-default"
      >
        <div
          className={cn(
            'absolute top-0 h-full rounded-xl bg-accent',
            dragging === 'middle' ? 'cursor-grabbing' : 'cursor-grab',
          )}
          style={{
            left: `${percent.left}%`,
            width: `${percent.right - percent.left}%`,
          }}
          onMouseDown={(e) => startDrag('middle', e)}
        />

        <RangeSliderThumb
          leftPercent={percent.left}
          isDragging={dragging === 'left'}
          onMouseDown={(e) => startDrag('left', e)}
        />
        <RangeSliderThumb
          leftPercent={percent.right}
          isDragging={dragging === 'right'}
          onMouseDown={(e) => startDrag('right', e)}
        />
      </div>

      <div className="flex justify-between text-xs text-muted">
        <span>{formatValue(resolvedMin)}</span>
        <span>{formatValue(resolvedMax)}</span>
      </div>
    </Surface>
  );
}
