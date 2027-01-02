'use client';

import { ArrowShapeTurnUpRight, Grip, Lock, Xmark } from '@gravity-ui/icons';
import { useSortable } from '@dnd-kit/react/sortable';
import { Checkbox, Chip, Tooltip } from '@heroui/react';
import { memo, useMemo } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { cn } from '@/lib/utils';

import { type DraftMetricRow, getDescendantIds } from '../utils/versionMetricTree';
import { OptionSelect } from './OptionSelect';

export const METRIC_ROW_GRID_CLASS =
  'grid grid-cols-[36px_44px_minmax(220px,1fr)_240px_110px_48px] items-center gap-2 px-3';

const ROOT_PARENT = '__root__';

interface SortableMetricRowProps {
  row: DraftMetricRow;
  index: number;
  depth: number;
  allRows: readonly DraftMetricRow[];
  depths: ReadonlyMap<number, number>;
  onParentChange: (metricId: number, parentMetricId: number | null) => void;
  onRequiredChange: (metricId: number, isRequired: boolean) => void;
  onRemove: (metricId: number) => void;
}

export const SortableMetricRow = memo(function SortableMetricRow({
  row,
  index,
  depth,
  allRows,
  depths,
  onParentChange,
  onRequiredChange,
  onRemove,
}: SortableMetricRowProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: row.metricId,
    index,
    type: 'version-metric',
    accept: 'version-metric',
    group: 'version-metrics',
    transition: { duration: 100 },
  });

  const parentOptions = useMemo(() => {
    const blocked = getDescendantIds(allRows, row.metricId);
    blocked.add(row.metricId);

    return allRows
      .filter((candidate) => !blocked.has(candidate.metricId))
      .map((candidate) => {
        const candidateDepth = depths.get(candidate.metricId) ?? 0;
        const prefix = candidateDepth > 0 ? `${'· '.repeat(candidateDepth)}` : '';
        return {
          value: String(candidate.metricId),
          label: `${prefix}${candidate.name} (${candidate.businessKey})`,
        };
      });
  }, [allRows, depths, row.metricId]);

  return (
    <div
      ref={ref}
      className={cn(
        'border-border/70 bg-surface border-b py-2.5 text-sm last:border-b-0',
        METRIC_ROW_GRID_CLASS,
        isDragging && 'bg-accent-soft/60 z-10 opacity-75 shadow-overlay',
      )}
    >
      <div className="flex justify-center">
        <button
          ref={handleRef}
          aria-label={`Перетащить метрику ${row.name}`}
          className="text-muted hover:text-foreground cursor-grab touch-none rounded-sm p-1 active:cursor-grabbing"
          type="button"
        >
          <Grip className="size-4" />
        </button>
      </div>

      <span className="text-muted text-center text-xs font-medium">{index + 1}</span>

      <div
        className="flex min-w-0 items-center gap-1.5"
        style={{ paddingLeft: `${depth * 20}px` }}
      >
        {depth > 0 ? (
          <ArrowShapeTurnUpRight className="text-muted size-3.5 shrink-0" />
        ) : null}
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-medium break-words">{row.name}</span>
          <code className="text-muted text-xs">{row.businessKey}</code>
          {!row.isActive ? (
            <Chip size="sm" variant="soft">
              <Chip.Label>Неактивна</Chip.Label>
            </Chip>
          ) : null}
        </div>
        {row.hasReportValues ? (
          <Tooltip delay={200}>
            <Tooltip.Trigger className="text-muted inline-flex shrink-0 cursor-default items-center">
              <Lock className="size-3.5" />
            </Tooltip.Trigger>
            <Tooltip.Content>
              По этой метрике уже есть значения в отчётах — убрать из версии нельзя
            </Tooltip.Content>
          </Tooltip>
        ) : null}
      </div>

      <div>
        <OptionSelect
          ariaLabel={`Родитель для ${row.name}`}
          emptyOption={{ value: ROOT_PARENT, label: '— корень —' }}
          options={parentOptions}
          triggerClassName="min-h-8 py-1 text-xs"
          value={row.parentMetricId !== null ? String(row.parentMetricId) : ''}
          onChange={(val) => onParentChange(row.metricId, val ? Number(val) : null)}
        />
      </div>

      <div className="flex justify-center">
        <Checkbox
          aria-label={`Обязательна: ${row.name}`}
          isSelected={row.isRequired}
          onChange={(isSelected) => onRequiredChange(row.metricId, isSelected)}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Content>
        </Checkbox>
      </div>

      <div className="flex justify-center">
        <ButtonIcon
          isDisabled={row.hasReportValues}
          label={
            row.hasReportValues
              ? 'Нельзя убрать: по метрике уже есть значения в отчётах'
              : 'Убрать из состава'
          }
          size="sm"
          variant="danger-soft"
          onPress={() => onRemove(row.metricId)}
        >
          <Xmark className="size-4" />
        </ButtonIcon>
      </div>
    </div>
  );
});
