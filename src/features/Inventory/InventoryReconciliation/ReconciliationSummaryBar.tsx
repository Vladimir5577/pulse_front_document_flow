'use client';

import { Chip } from '@heroui/react';

import { formatDateHumanized } from '@/lib/utils';
import type {
  InventoryComparisonStatusValue,
  InventoryReconciliation,
  InventoryReconciliationLineFilters,
  InventoryReconciliationStatusValue,
  InventoryReconciliationSummary,
  InventoryResolutionStatusValue,
} from '@/types/features/inventory';

const STATUS_CHIP_COLORS: Record<
  InventoryReconciliationStatusValue,
  'default' | 'warning' | 'success'
> = {
  draft: 'default',
  in_progress: 'warning',
  done: 'success',
};

type CounterProps = {
  label: string;
  value: number;
  active?: boolean;
  /** Главная цифра экрана — выделяем рамкой акцента. */
  highlighted?: boolean;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  hint?: string;
  onPress: () => void;
};

/** Кликабельный счётчик: клик ставит соответствующий фильтр таблицы строк. */
function Counter({ label, value, active = false, highlighted = false, tone = 'default', hint, onPress }: CounterProps) {
  const toneTextClass =
    tone === 'success'
      ? 'text-success'
      : tone === 'warning'
        ? 'text-warning'
        : tone === 'danger'
          ? 'text-danger'
          : 'text-foreground';

  return (
    <button
      type="button"
      aria-pressed={active}
      className={[
        'flex min-w-[120px] flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors',
        highlighted ? 'border-accent bg-accent-soft' : 'border-border',
        active ? 'ring-accent ring-2' : 'hover:bg-default/20',
      ].join(' ')}
      onClick={onPress}
    >
      <span className={`text-lg leading-tight font-semibold tabular-nums ${toneTextClass}`}>
        {value}
      </span>
      <span className="text-muted text-xs leading-tight">{label}</span>
      {hint ? <span className="text-muted text-[11px] leading-snug">{hint}</span> : null}
    </button>
  );
}

export type ReconciliationSummaryBarProps = {
  reconciliation: InventoryReconciliation;
  summary: InventoryReconciliationSummary;
  filters: InventoryReconciliationLineFilters;
  onFilterChange: (filters: Partial<InventoryReconciliationLineFilters>) => void;
};

/**
 * Шапка открытой сверки. Сводка — два независимых разреза:
 * «Результат сравнения» считается по comparison_status, «Решения» — по resolution_status,
 * их суммы пересекаются, поэтому рисуем отдельными рядами и не складываем.
 */
export function ReconciliationSummaryBar({
  reconciliation,
  summary,
  filters,
  onFilterChange,
}: ReconciliationSummaryBarProps) {
  const withoutResolution = summary.total - summary.explained - summary.to_clarify;

  const setComparison = (comparisonStatus: InventoryComparisonStatusValue | '') =>
    onFilterChange({ comparisonStatus });
  const setResolution = (resolutionStatus: InventoryResolutionStatusValue | '') =>
    onFilterChange({ resolutionStatus });

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-base font-semibold">
          {reconciliation.title ?? 'Сверка с 1С'}
        </h2>
        <Chip color={STATUS_CHIP_COLORS[reconciliation.status.value]} size="sm" variant="soft">
          {reconciliation.status.label}
        </Chip>
        <span className="text-muted text-sm">
          {reconciliation.warehouse?.name ?? 'Склад не указан'}
        </span>
        <span className="text-muted text-sm">
          на {formatDateHumanized(reconciliation.as_of_date)}
        </span>
        <span className="text-muted text-sm">
          запустил {reconciliation.created_by?.fullName ?? '—'},{' '}
          {formatDateHumanized(reconciliation.created_at)}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-muted text-xs font-semibold uppercase tracking-wide">
          Результат сравнения
        </p>
        <div className="flex flex-wrap gap-2">
          <Counter
            active={filters.comparisonStatus === ''}
            label="Всего строк"
            value={summary.total}
            onPress={() => setComparison('')}
          />
          <Counter
            active={filters.comparisonStatus === 'ok'}
            label="Совпадает"
            tone="success"
            value={summary.ok}
            onPress={() => setComparison('ok')}
          />
          <Counter
            active={filters.comparisonStatus === 'qty_mismatch'}
            label="Расхождение количества"
            tone="warning"
            value={summary.qty_mismatch}
            onPress={() => setComparison('qty_mismatch')}
          />
          <Counter
            active={filters.comparisonStatus === 'missing_in_system'}
            label="Отсутствует в системе"
            tone="danger"
            value={summary.missing_in_system}
            onPress={() => setComparison('missing_in_system')}
          />
          <Counter
            active={filters.comparisonStatus === 'missing_in_1c'}
            label="Отсутствует в 1С"
            tone="danger"
            value={summary.missing_in_1c}
            onPress={() => setComparison('missing_in_1c')}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-muted text-xs font-semibold uppercase tracking-wide">Решения</p>
        <div className="flex flex-wrap gap-2">
          <Counter
            active={filters.resolutionStatus === 'explained'}
            highlighted
            hint="Расходники: в системе выданное списывается сразу, в 1С — по акту. Разница совпала с расходом."
            label="Объяснено автоматически"
            tone="success"
            value={summary.explained}
            onPress={() => setResolution('explained')}
          />
          <Counter
            active={filters.resolutionStatus === 'to_clarify'}
            label="Требует уточнения"
            tone="warning"
            value={summary.to_clarify}
            onPress={() => setResolution('to_clarify')}
          />
          <Counter
            active={filters.resolutionStatus === 'none'}
            label="Без решения"
            value={withoutResolution}
            onPress={() => setResolution('none')}
          />
        </div>
      </div>
    </div>
  );
}
