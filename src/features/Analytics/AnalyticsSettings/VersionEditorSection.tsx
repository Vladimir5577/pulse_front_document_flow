'use client';

import { ArrowLeft, ArrowRotateLeft, Check, Plus } from '@gravity-ui/icons';
import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Button, Checkbox, Chip, Input, Spinner } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { type ComponentProps, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import {
  fetchAnalyticsAdminVersionEditor,
  saveAnalyticsAdminVersionMetrics,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  AnalyticsAdminVersionAvailableMetric,
  AnalyticsAdminVersionEditorResponse,
  AnalyticsAdminVersionMetricWriteItem,
} from '@/types/features/analyticsSettings';

import { METRIC_ROW_GRID_CLASS, SortableMetricRow } from './components/SortableMetricRow';
import { calcDepths, type DraftMetricRow, flattenDraftRows } from './utils/versionMetricTree';

const DND_PLUGINS: ComponentProps<typeof DragDropProvider>['plugins'] = (defaults) =>
  defaults.map((plugin) =>
    plugin === Feedback
      ? Feedback.configure({
        dropAnimation: { duration: 30 },
        keyboardTransition: { duration: 30 },
      })
      : plugin,
  );

const DND_SENSORS: ComponentProps<typeof DragDropProvider>['sensors'] = (defaults) =>
  defaults.map((sensor) =>
    sensor === PointerSensor
      ? PointerSensor.configure({
        activationConstraints: (event) =>
          event.pointerType === 'touch'
            ? [new PointerActivationConstraints.Delay({ value: 200, tolerance: 5 })]
            : [new PointerActivationConstraints.Distance({ value: 3 })],
      })
      : sensor,
  );

function buildInitialRows(data: AnalyticsAdminVersionEditorResponse): DraftMetricRow[] {
  return data.selectedMetrics.map((m) => ({
    metricId: m.metricId,
    businessKey: m.businessKey,
    name: m.name,
    unit: m.unit,
    type: m.type,
    category: m.category,
    categoryLabel: m.categoryLabel,
    isActive: m.isActive,
    isRequired: m.isRequired,
    parentMetricId: m.parentMetricId,
    hasReportValues: m.hasReportValues,
  }));
}

interface VersionEditorSectionProps {
  boardId: number;
  versionId: number;
}

export function VersionEditorSection({ boardId, versionId }: VersionEditorSectionProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirm = useConfirm();
  const { versionEditor, versionEditorLoading, versionEditorError, versionEditorSaving } =
    useAppSelector((state) => state.analyticsSettings);

  const [rows, setRows] = useState<DraftMetricRow[]>([]);
  const [available, setAvailable] = useState<AnalyticsAdminVersionAvailableMetric[]>([]);
  const [checkedAvailable, setCheckedAvailable] = useState<Set<number>>(() => new Set());
  const [searchAvailable, setSearchAvailable] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const rowsRef = useRef(rows);
  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const isValidBoardId = Number.isInteger(boardId) && boardId > 0;
  const isValidParams = isValidBoardId && Number.isInteger(versionId) && versionId > 0;

  useEffect(() => {
    if (isValidParams) {
      void dispatch(fetchAnalyticsAdminVersionEditor(boardId, versionId));
    }
  }, [boardId, dispatch, isValidParams, versionId]);

  const data =
    isValidParams &&
    versionEditor &&
    versionEditor.board.id === boardId &&
    versionEditor.version.id === versionId
      ? versionEditor
      : null;

  useEffect(() => {
    if (!data) return;
    setRows(buildInitialRows(data));
    setAvailable(data.availableMetrics);
    setCheckedAvailable(new Set());
    setIsDirty(false);
  }, [data]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const depths = useMemo(() => calcDepths(rows), [rows]);

  const filteredAvailable = useMemo(() => {
    const q = searchAvailable.trim().toLowerCase();
    if (!q) return available;
    return available.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.businessKey.toLowerCase().includes(q),
    );
  }, [available, searchAvailable]);

  const handleBack = useCallback(async () => {
    const targetHref = isValidBoardId
      ? `/analytics-settings/boards/${boardId}`
      : '/analytics-settings/boards';
    if (isDirty) {
      const ok = await confirm({
        title: 'Есть несохранённые изменения',
        message: 'Если уйти со страницы, изменения состава версии будут потеряны.',
        confirmLabel: 'Уйти без сохранения',
        danger: true,
      });
      if (!ok) return;
    }
    router.push(targetHref);
  }, [boardId, confirm, isDirty, isValidBoardId, router]);

  const handleReset = useCallback(() => {
    if (!data) return;
    setRows(buildInitialRows(data));
    setAvailable(data.availableMetrics);
    setCheckedAvailable(new Set());
    setIsDirty(false);
  }, [data]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    if (event.canceled) return;
    const { source } = event.operation;
    if (!source || !isSortable(source)) return;

    const draggedId = Number(source.id);
    const targetIndex = source.index;
    const current = rowsRef.current;
    const oldIndex = current.findIndex((r) => r.metricId === draggedId);

    if (oldIndex < 0 || targetIndex < 0 || targetIndex >= current.length || oldIndex === targetIndex) {
      return;
    }

    const reordered = [...current];
    const [moved] = reordered.splice(oldIndex, 1);
    reordered.splice(targetIndex, 0, moved);
    const normalized = flattenDraftRows(reordered);

    const changed = normalized.some((r, idx) => r.metricId !== current[idx]?.metricId);
    if (!changed) return;

    setRows(normalized);
    setIsDirty(true);
  }, []);

  const handleParentChange = useCallback((metricId: number, parentMetricId: number | null) => {
    setRows((prev) =>
      flattenDraftRows(
        prev.map((row) => (row.metricId === metricId ? { ...row, parentMetricId } : row)),
      ),
    );
    setIsDirty(true);
  }, []);

  const handleRequiredChange = useCallback((metricId: number, isRequired: boolean) => {
    setRows((prev) =>
      prev.map((row) => (row.metricId === metricId ? { ...row, isRequired } : row)),
    );
    setIsDirty(true);
  }, []);

  const handleRemove = useCallback((metricId: number) => {
    const target = rowsRef.current.find((r) => r.metricId === metricId);
    if (!target) return;

    setRows((prev) =>
      flattenDraftRows(
        prev
          .filter((r) => r.metricId !== metricId)
          .map((r) => (r.parentMetricId === metricId ? { ...r, parentMetricId: null } : r)),
      ),
    );
    setAvailable((prev) =>
      prev.some((item) => item.metricId === target.metricId)
        ? prev
        : [
          ...prev,
          {
            metricId: target.metricId,
            businessKey: target.businessKey,
            name: target.name,
            unit: target.unit,
            type: target.type,
            category: target.category,
            categoryLabel: target.categoryLabel,
            isActive: target.isActive,
          },
        ],
    );
    setIsDirty(true);
  }, []);

  const handleToggleAvailable = useCallback((metricId: number, checked: boolean) => {
    setCheckedAvailable((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(metricId);
      } else {
        next.delete(metricId);
      }
      return next;
    });
  }, []);

  const addMetricsToDraft = useCallback((metricsToAdd: AnalyticsAdminVersionAvailableMetric[]) => {
    if (metricsToAdd.length === 0) return;
    const ids = new Set(metricsToAdd.map((m) => m.metricId));

    setRows((prev) =>
      flattenDraftRows([
        ...prev,
        ...metricsToAdd.map((item) => ({
          metricId: item.metricId,
          businessKey: item.businessKey,
          name: item.name,
          unit: item.unit,
          type: item.type,
          category: item.category,
          categoryLabel: item.categoryLabel,
          isActive: item.isActive,
          isRequired: false,
          parentMetricId: null,
          hasReportValues: false,
        })),
      ]),
    );
    setAvailable((prev) => prev.filter((item) => !ids.has(item.metricId)));
    setCheckedAvailable((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
    setIsDirty(true);
  }, []);

  const handleAddSelected = useCallback(() => {
    if (checkedAvailable.size === 0) return;
    addMetricsToDraft(available.filter((item) => checkedAvailable.has(item.metricId)));
  }, [addMetricsToDraft, available, checkedAvailable]);

  const handleSave = useCallback(async () => {
    const payload: AnalyticsAdminVersionMetricWriteItem[] = rows.map((row, idx) => ({
      metricId: row.metricId,
      position: idx + 1,
      isRequired: row.isRequired,
      parentMetricId: row.parentMetricId,
    }));

    try {
      await dispatch(saveAnalyticsAdminVersionMetrics(boardId, versionId, payload));
      toast.success('Состав метрик сохранён');
    } catch {
      // Ошибка показана в apiFetch
    }
  }, [boardId, dispatch, rows, versionId]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="tertiary" onPress={() => void handleBack()}>
          <ArrowLeft className="size-4" />
          Назад к доске
        </Button>
        {data ? (
          <div className="flex flex-wrap items-center gap-2">
            {isDirty ? (
              <Button
                isDisabled={versionEditorSaving}
                variant="tertiary"
                onPress={handleReset}
              >
                <ArrowRotateLeft className="size-4" />
                Сбросить
              </Button>
            ) : null}
            <Button
              isDisabled={!isDirty || versionEditorSaving}
              variant="primary"
              onPress={() => void handleSave()}
            >
              {versionEditorSaving ? (
                <Spinner color="current" size="sm" />
              ) : (
                <Check className="size-4" />
              )}
              Сохранить состав{isDirty ? ' *' : ''}
            </Button>
          </div>
        ) : null}
      </div>

      {!isValidParams ? (
        <Widget className="w-full">
          <Widget.Content>
            <p className="text-danger text-sm" role="alert">
              Некорректный идентификатор доски или версии.
            </p>
          </Widget.Content>
        </Widget>
      ) : versionEditorLoading && !data ? (
        <div className="flex justify-center py-16">
          <Spinner color="accent" size="lg" />
        </div>
      ) : versionEditorError && !data ? (
        <Widget className="w-full">
          <Widget.Content>
            <p className="text-danger text-sm" role="alert">
              {versionEditorError}
            </p>
          </Widget.Content>
        </Widget>
      ) : data ? (
        <>
          <Widget className="w-full">
            <Widget.Header className="flex h-auto flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex flex-col gap-1">
                <Widget.Title>
                  Состав метрик — v{data.version.versionNumber} ({rows.length})
                </Widget.Title>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-muted text-sm">{data.board.name}</span>
                  <Chip
                    color={data.version.isActive ? 'success' : 'default'}
                    size="sm"
                    variant="soft"
                  >
                    <Chip.Label>
                      {data.version.isActive ? 'Активная' : 'Неактивная'}
                    </Chip.Label>
                  </Chip>
                  <Chip size="sm" variant="soft">
                    <Chip.Label>{data.board.categoryLabel}</Chip.Label>
                  </Chip>
                </div>
              </div>
            </Widget.Header>

            <Widget.Content>
              {rows.length === 0 ? (
                <p className="text-muted py-8 text-center text-sm">
                  Состав пуст. Добавьте метрики из списка ниже.
                </p>
              ) : (
                <div className="border-border overflow-x-auto rounded-xl border">
                  <div className="min-w-[760px]">
                    <div
                      className={cn(
                        'border-border bg-accent-soft text-muted border-b py-2.5 text-xs font-semibold',
                        METRIC_ROW_GRID_CLASS,
                      )}
                    >
                      <span />
                      <span className="text-center">№</span>
                      <span>Метрика</span>
                      <span>Родитель</span>
                      <span className="text-center">Обязательна</span>
                      <span />
                    </div>
                    <DragDropProvider
                      plugins={DND_PLUGINS}
                      sensors={DND_SENSORS}
                      onDragEnd={handleDragEnd}
                    >
                      {rows.map((row, index) => (
                        <SortableMetricRow
                          key={row.metricId}
                          allRows={rows}
                          depth={depths.get(row.metricId) ?? 0}
                          depths={depths}
                          index={index}
                          row={row}
                          onParentChange={handleParentChange}
                          onRemove={handleRemove}
                          onRequiredChange={handleRequiredChange}
                        />
                      ))}
                    </DragDropProvider>
                  </div>
                </div>
              )}
            </Widget.Content>
          </Widget>

          <Widget className="w-full">
            <Widget.Header className="flex h-auto flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <Widget.Title>Добавить метрику</Widget.Title>
                <Widget.Description>
                  Доступны метрики категории «{data.board.categoryLabel}» ({available.length})
                </Widget.Description>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  isDisabled={checkedAvailable.size === 0}
                  variant="secondary"
                  onPress={handleAddSelected}
                >
                  <Plus className="size-4" />
                  Добавить выбранные
                  {checkedAvailable.size > 0 ? ` (${checkedAvailable.size})` : ''}
                </Button>
                {isDirty ? (
                  <Button
                    isDisabled={versionEditorSaving}
                    variant="primary"
                    onPress={() => void handleSave()}
                  >
                    {versionEditorSaving ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    Сохранить состав
                  </Button>
                ) : null}
              </div>
            </Widget.Header>

            <Widget.Content className="flex flex-col gap-3">
              <Input
                aria-label="Поиск доступных метрик"
                className="max-w-md"
                placeholder="Поиск по названию или бизнес-ключу…"
                value={searchAvailable}
                onChange={(e) => setSearchAvailable(e.target.value)}
              />

              {filteredAvailable.length === 0 ? (
                <p className="text-muted py-6 text-center text-sm">
                  {available.length === 0
                    ? 'Все метрики этой категории уже добавлены на доску'
                    : 'Нет метрик по запросу'}
                </p>
              ) : (
                <div className="border-border divide-border/60 max-h-[380px] divide-y overflow-y-auto rounded-xl border">
                  {filteredAvailable.map((metric) => {
                    const isChecked = checkedAvailable.has(metric.metricId);
                    return (
                      <div
                        key={metric.metricId}
                        className="hover:bg-default/20 flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <Checkbox
                          className="min-w-0 flex-1"
                          isSelected={isChecked}
                          onChange={(checked) => handleToggleAvailable(metric.metricId, checked)}
                        >
                          <Checkbox.Content>
                            <Checkbox.Control>
                              <Checkbox.Indicator />
                            </Checkbox.Control>
                            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                              <span className="font-medium">{metric.name}</span>
                              <code className="text-muted text-xs">{metric.businessKey}</code>
                              {metric.unit ? (
                                <span className="text-muted text-xs">({metric.unit})</span>
                              ) : null}
                            </div>
                          </Checkbox.Content>
                        </Checkbox>
                        <div className="flex shrink-0 items-center gap-2">
                          {!metric.isActive ? (
                            <Chip size="sm" variant="soft">
                              <Chip.Label>Неактивна</Chip.Label>
                            </Chip>
                          ) : null}
                          <ButtonIcon
                            label={`Добавить «${metric.name}» в состав`}
                            size="sm"
                            variant="ghost"
                            onPress={() => addMetricsToDraft([metric])}
                          >
                            <Plus className="size-4" />
                          </ButtonIcon>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Widget.Content>
          </Widget>
        </>
      ) : null}
    </>
  );
}
