'use client';

import { ArrowRotateLeft, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Spinner, Table, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import {
  resetMetricsFilters,
  setMetricsFilters,
  setMetricsPage,
} from '@/redux/analyticsSettings/analyticsSettingsSlice';
import {
  deleteAnalyticsAdminMetric,
  fetchAnalyticsAdminMetrics,
} from '@/redux/analyticsSettings/analyticsSettingsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { AnalyticsAdminMetricItem } from '@/types/features/analyticsSettings';

import { MetricFormModal } from './MetricFormModal';
import { OptionSelect } from './OptionSelect';

const FILTER_ALL = '__all__';

const ACTIVE_OPTIONS = [
  { value: '1', label: 'Активна' },
  { value: '0', label: 'Неактивна' },
] as const;

export function MetricsSection() {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const {
    metrics,
    metricsMeta,
    metricsFilters,
    metricsPage,
    metricsPagination,
    metricsLoading,
    metricsError,
    metricDeletingId,
  } = useAppSelector((state) => state.analyticsSettings);

  const [searchDraft, setSearchDraft] = useState(metricsFilters.search);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMetric, setEditingMetric] = useState<AnalyticsAdminMetricItem | null>(null);

  useEffect(() => {
    void dispatch(fetchAnalyticsAdminMetrics());
  }, [dispatch, metricsFilters, metricsPage]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchDraft !== metricsFilters.search) {
        dispatch(setMetricsFilters({ search: searchDraft }));
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [dispatch, metricsFilters.search, searchDraft]);

  const hasFilters =
    metricsFilters.search.trim() !== '' ||
    metricsFilters.category !== '' ||
    metricsFilters.type !== '' ||
    metricsFilters.isActive !== '';

  const typeFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of metricsMeta.types) {
      map.set(opt.value, opt.label);
    }
    for (const rawType of metricsMeta.distinctTypes) {
      if (!map.has(rawType)) {
        map.set(rawType, rawType);
      }
    }
    if (metricsFilters.type && !map.has(metricsFilters.type)) {
      map.set(metricsFilters.type, metricsFilters.type);
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [metricsFilters.type, metricsMeta.distinctTypes, metricsMeta.types]);

  const handleResetFilters = useCallback(() => {
    setSearchDraft('');
    dispatch(resetMetricsFilters());
  }, [dispatch]);

  const handleOpenCreate = useCallback(() => {
    setEditingMetric(null);
    setModalOpen(true);
  }, []);

  const handleOpenEdit = useCallback((metric: AnalyticsAdminMetricItem) => {
    setEditingMetric(metric);
    setModalOpen(true);
  }, []);

  const handleDelete = useCallback(
    async (metric: AnalyticsAdminMetricItem) => {
      const ok = await confirm({
        title: 'Удалить метрику?',
        message: `Метрика «${metric.name}» (${metric.businessKey}) будет удалена. Удаление невозможно, если она используется в версиях досок.`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteAnalyticsAdminMetric(metric.id));
        toast.success('Метрика удалена');
      } catch {
        // Ошибка показана в apiFetch
      }
    },
    [confirm, dispatch],
  );

  return (
    <>
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <TextField className="min-w-[220px] flex-1 sm:max-w-xs">
            <Label>Поиск</Label>
            <Input
              fullWidth
              placeholder="Название или бизнес-ключ"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </TextField>

          <OptionSelect
            className="w-full sm:w-48"
            emptyOption={{ value: FILTER_ALL, label: 'Все категории' }}
            label="Категория"
            options={metricsMeta.categories}
            value={metricsFilters.category}
            onChange={(val) => dispatch(setMetricsFilters({ category: val }))}
          />

          <OptionSelect
            className="w-full sm:w-44"
            emptyOption={{ value: FILTER_ALL, label: 'Все типы' }}
            label="Тип"
            options={typeFilterOptions}
            value={metricsFilters.type}
            onChange={(val) => dispatch(setMetricsFilters({ type: val }))}
          />

          <OptionSelect
            className="w-full sm:w-40"
            emptyOption={{ value: FILTER_ALL, label: 'Все' }}
            label="Статус"
            options={ACTIVE_OPTIONS}
            value={metricsFilters.isActive}
            onChange={(val) => dispatch(setMetricsFilters({ isActive: val }))}
          />

          {hasFilters ? (
            <Button variant="tertiary" onPress={handleResetFilters}>
              <ArrowRotateLeft className="size-4" />
              Сбросить
            </Button>
          ) : null}

          <Button className="ms-auto shrink-0" variant="primary" onPress={handleOpenCreate}>
            <Plus className="size-4" />
            Создать метрику
          </Button>
        </div>

        {metricsError ? (
          <p className="text-danger text-sm" role="alert">
            {metricsError}
          </p>
        ) : null}

        {metricsLoading && metrics.length === 0 ? (
          <div className="flex justify-center py-12">
            <Spinner color="accent" size="lg" />
          </div>
        ) : (
          <TableCommon
            ariaLabel="Метрики аналитики"
            className={cn('transition-opacity', metricsLoading && 'opacity-60')}
            contentClassName="min-w-[880px]"
          >
            <Table.Header>
              <Table.Column className="w-[64px]">ID</Table.Column>
              <Table.Column className="min-w-[180px]">Бизнес-ключ</Table.Column>
              <Table.Column isRowHeader className="min-w-[220px]">
                Название
              </Table.Column>
              <Table.Column className="min-w-[150px]">Категория</Table.Column>
              <Table.Column className="w-[110px]">Тип</Table.Column>
              <Table.Column className="w-[90px]">Ед. изм.</Table.Column>
              <Table.Column className="min-w-[130px]">Агрегация</Table.Column>
              <Table.Column className="w-[100px]">Активна</Table.Column>
              <Table.Column className="w-[100px] text-right">Действия</Table.Column>
            </Table.Header>
            <Table.Body
              renderEmptyState={() => (
                <div className="text-muted py-10 text-center text-sm">
                  {hasFilters ? 'По выбранным фильтрам метрик нет' : 'Метрики пока не созданы'}
                </div>
              )}
            >
              {metrics.map((metric) => {
                const isDeleting = metricDeletingId === metric.id;
                return (
                  <Table.Row key={metric.id} id={String(metric.id)}>
                    <Table.Cell className="text-muted text-sm">{metric.id}</Table.Cell>
                    <Table.Cell>
                      <code className="text-foreground text-xs">{metric.businessKey}</code>
                    </Table.Cell>
                    <Table.Cell className="font-medium">{metric.name}</Table.Cell>
                    <Table.Cell>
                      {metric.categoryLabel ? (
                        <Chip size="sm" variant="soft">
                          <Chip.Label>{metric.categoryLabel}</Chip.Label>
                        </Chip>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </Table.Cell>
                    <Table.Cell className="text-sm">{metric.typeLabel}</Table.Cell>
                    <Table.Cell className="text-sm">{metric.unit || '—'}</Table.Cell>
                    <Table.Cell>
                      <Chip color="accent" size="sm" variant="soft">
                        <Chip.Label>{metric.aggregationTypeLabel}</Chip.Label>
                      </Chip>
                    </Table.Cell>
                    <Table.Cell>
                      <Chip
                        color={metric.isActive ? 'success' : 'default'}
                        size="sm"
                        variant="soft"
                      >
                        <Chip.Label>{metric.isActive ? 'Да' : 'Нет'}</Chip.Label>
                      </Chip>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex justify-end gap-1">
                        <ButtonIcon
                          label="Редактировать"
                          size="sm"
                          variant="ghost"
                          onPress={() => handleOpenEdit(metric)}
                        >
                          <Pencil className="size-4" />
                        </ButtonIcon>
                        <ButtonIcon
                          isDisabled={isDeleting}
                          label="Удалить"
                          size="sm"
                          variant="danger-soft"
                          onPress={() => void handleDelete(metric)}
                        >
                          {isDeleting ? (
                            <Spinner color="current" size="sm" />
                          ) : (
                            <TrashBin className="size-4" />
                          )}
                        </ButtonIcon>
                      </div>
                    </Table.Cell>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </TableCommon>
        )}

        {metricsPagination.total_pages > 1 ? (
          <Pagination
            currentPage={metricsPagination.current_page}
            isLoading={metricsLoading}
            itemsPerPage={metricsPagination.items_per_page}
            totalItems={metricsPagination.total_items}
            totalPages={metricsPagination.total_pages}
            onPageChange={(nextPage) => dispatch(setMetricsPage(nextPage))}
          />
        ) : null}
      </div>

      <MetricFormModal
        isOpen={modalOpen}
        meta={metricsMeta}
        metric={editingMetric}
        onOpenChange={setModalOpen}
      />
    </>
  );
}
