'use client';

import { ArrowShapeTurnUpRight, ListUl } from '@gravity-ui/icons';
import { Button, Input } from '@heroui/react';
import { Segment } from '@heroui-pro/react';
import { Fragment } from 'react';

import type {
  AnalyticsMetricNoteNode,
  AnalyticsReportMetricItem,
} from '@/types/features/analyticsReports';

import { countNotesTreeNodes } from '../utils/notesTree';
import { MetricNotesEditor } from './MetricNotesEditor';

const NUMERIC_METRIC_TYPES = new Set(['number', 'currency', 'distance', 'liters', 'count']);

export function MetricNameCell({ metric }: { metric: AnalyticsReportMetricItem }) {
  return (
    <td
      className="py-3 pr-4 align-middle"
      style={{ paddingLeft: `${16 + metric.depth * 32}px` }}
    >
      <div className="flex items-center gap-1.5">
        {metric.depth > 0 ? (
          <ArrowShapeTurnUpRight className="text-muted size-3.5 shrink-0" />
        ) : null}
        <span className="font-medium">{metric.name}</span>
        {metric.isRequired ? (
          <span className="text-danger font-semibold" title="Обязательная метрика">
            *
          </span>
        ) : null}
      </div>
    </td>
  );
}

interface ReportMetricsFormProps {
  metrics: AnalyticsReportMetricItem[];
  values: Record<string, string>;
  notes: Record<string, AnalyticsMetricNoteNode[]>;
  expandedNoteIds: Record<string, boolean>;
  canEdit: boolean;
  onValueChange: (vmId: string, nextValue: string) => void;
  onNotesChange: (vmId: string, nextNodes: AnalyticsMetricNoteNode[]) => void;
  onToggleNotes: (vmId: string) => void;
}

export function ReportMetricsForm({
  metrics,
  values,
  notes,
  expandedNoteIds,
  canEdit,
  onValueChange,
  onNotesChange,
  onToggleNotes,
}: ReportMetricsFormProps) {
  if (metrics.length === 0) {
    return <p className="text-muted py-6 text-sm">В версии доски нет метрик.</p>;
  }

  return (
    <div className="border-border bg-surface overflow-x-auto rounded-xl border">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-border border-b text-left">
            <th className="text-muted px-4 py-3 font-semibold">Метрика</th>
            <th className="text-muted w-28 px-4 py-3 font-semibold">Ед. изм.</th>
            <th className="text-muted w-64 px-4 py-3 font-semibold">Значение</th>
            <th className="text-muted w-48 px-4 py-3 font-semibold">Описание</th>
          </tr>
        </thead>
        <tbody>
          {metrics.map((metric) => {
            const vmId = String(metric.versionMetricId);
            const value = values[vmId] ?? '';
            const metricNotes = notes[vmId] ?? [];
            const notesCount = countNotesTreeNodes(metricNotes);
            const isExpanded = Boolean(expandedNoteIds[vmId]);
            const isNumeric = NUMERIC_METRIC_TYPES.has(metric.type);

            return (
              <Fragment key={vmId}>
                <tr className="border-border/70 border-b last:border-b-0">
                  <MetricNameCell metric={metric} />
                  <td className="text-muted px-4 py-3 align-middle">{metric.unit || '—'}</td>
                  <td className="px-4 py-2.5 align-middle">
                    {metric.type === 'bool' ? (
                      <Segment
                        aria-label={metric.name}
                        className="w-full max-w-[200px]"
                        isDisabled={!canEdit}
                        selectedKey={value === '1' ? '1' : value === '0' ? '0' : 'none'}
                        size="sm"
                        onSelectionChange={(key) => {
                          const nextKey = String(key);
                          onValueChange(vmId, nextKey === 'none' ? '' : nextKey);
                        }}
                      >
                        <Segment.Item id="1" className="flex-1">
                          Да
                        </Segment.Item>
                        <Segment.Item id="0" className="flex-1">
                          Нет
                        </Segment.Item>
                        <Segment.Item id="none" className="flex-1">
                          —
                        </Segment.Item>
                      </Segment>
                    ) : (
                      <Input
                        fullWidth
                        variant="secondary"
                        aria-label={metric.name}
                        type={isNumeric ? 'number' : 'text'}
                        step={isNumeric ? 'any' : undefined}
                        value={value}
                        disabled={!canEdit}
                        onChange={(event) => onValueChange(vmId, event.target.value)}
                      />
                    )}
                  </td>
                  <td className="px-4 py-2.5 align-middle">
                    {canEdit || notesCount > 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isExpanded || notesCount > 0 ? 'secondary' : 'tertiary'}
                        onPress={() => onToggleNotes(vmId)}
                      >
                        <ListUl className="size-3.5" />
                        {notesCount > 0 ? `Описание (${notesCount})` : 'Добавить описание'}
                      </Button>
                    ) : (
                      <span className="text-muted text-xs">—</span>
                    )}
                  </td>
                </tr>

                {isExpanded ? (
                  <tr className="border-border/70 bg-background/60 border-b">
                    <td
                      colSpan={4}
                      className="py-3 pr-4"
                      style={{ paddingLeft: `${16 + metric.depth * 32}px` }}
                    >
                      <MetricNotesEditor
                        nodes={metricNotes}
                        readOnly={!canEdit}
                        onChange={(nextNodes) => onNotesChange(vmId, nextNodes)}
                      />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
