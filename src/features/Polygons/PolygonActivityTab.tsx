'use client';

import { ArrowRotateRight, ClockArrowRotateLeft, FunnelXmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPolygonActivity } from '@/redux/polygons/polygonsThunk';
import type { PolygonActivityFilters } from '@/types/features/polygons';

import {
  ALL_FILTER_KEY,
  CAMERA_STATUS_CHOICES,
  DEFAULT_PAGE_SIZE,
  SCALE_STATUS_CHOICES,
} from './constants';
import {
  formatDateTimeRu,
  formatSignedWeightKg,
  getCameraStatusMeta,
  getScaleStatusMeta,
} from './utils';

const COLUMNS = [
  { id: 'createdAt', name: 'Дата изменения', className: 'w-[190px]' },
  { id: 'polygon', name: 'Полигон', className: 'min-w-[220px]' },
  { id: 'scaleStatus', name: 'Статус весов', className: 'w-[280px]' },
  { id: 'cameraStatus', name: 'Статус камеры', className: 'w-[180px]' },
] as const;

function TableSkeleton() {
  return (
    <div className="space-y-2 px-2 py-3" aria-hidden>
      {Array.from({ length: 8 }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-4 py-2">
          <Skeleton className="h-4 w-36 rounded" />
          <Skeleton className="h-4 flex-1 rounded" />
          <Skeleton className="h-5 w-40 rounded-full" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function PolygonActivityTab() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawUrlPolygonId = (searchParams.get('polygon_id') ?? '').trim();
  const urlPolygonId = /^[1-9]\d*$/.test(rawUrlPolygonId) ? rawUrlPolygonId : '';

  const {
    polygons,
    activity,
    activityPagination,
    activityLoading,
    activityError,
  } = useAppSelector((state) => state.polygons);

  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<PolygonActivityFilters>({
    polygonId: urlPolygonId,
    scaleStatus: '',
    cameraStatus: '',
    dateFrom: '',
    dateTo: '',
  });

  useEffect(() => {
    setFilters((prev) => {
      if (prev.polygonId === urlPolygonId) return prev;
      return { ...prev, polygonId: urlPolygonId };
    });
    setPage(1);
  }, [urlPolygonId]);

  const load = useCallback(() => {
    void dispatch(
      fetchPolygonActivity({
        page,
        pageSize: DEFAULT_PAGE_SIZE,
        filters,
      }),
    ).then((res) => {
      if (res && page > 1 && res.items.length === 0 && res.pagination.total_pages < page) {
        setPage(Math.max(1, res.pagination.total_pages));
      }
    });
  }, [dispatch, filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const syncPolygonUrl = useCallback(
    (nextPolygonId: string) => {
      const nextUrl = nextPolygonId
        ? `/weighing/activity?polygon_id=${encodeURIComponent(nextPolygonId)}`
        : '/weighing/activity';
      router.replace(nextUrl, { scroll: false });
    },
    [router],
  );

  const hasFilters = Boolean(
    filters.polygonId ||
      filters.scaleStatus ||
      filters.cameraStatus ||
      filters.dateFrom ||
      filters.dateTo,
  );

  const handleResetFilters = useCallback(() => {
    setFilters({
      polygonId: '',
      scaleStatus: '',
      cameraStatus: '',
      dateFrom: '',
      dateTo: '',
    });
    setPage(1);
    if (urlPolygonId) {
      syncPolygonUrl('');
    }
  }, [syncPolygonUrl, urlPolygonId]);

  const selectedPolygonName = polygons.find(
    (p) => String(p.id) === filters.polygonId,
  )?.name;

  const selectedScaleLabel = SCALE_STATUS_CHOICES.find(
    (c) => c.value === filters.scaleStatus,
  )?.label;

  const selectedCameraLabel = CAMERA_STATUS_CHOICES.find(
    (c) => c.value === filters.cameraStatus,
  )?.label;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="flex flex-col gap-1.5">
          <Label>Полигон</Label>
          <Select
            aria-label="Полигон"
            className="w-full"
            placeholder="Все полигоны"
            value={filters.polygonId || ALL_FILTER_KEY}
            onChange={(next: Key | null) => {
              const val = next ? String(next) : ALL_FILTER_KEY;
              const nextPolygonId = val === ALL_FILTER_KEY ? '' : val;
              setFilters((prev) => ({
                ...prev,
                polygonId: nextPolygonId,
              }));
              setPage(1);
              syncPolygonUrl(nextPolygonId);
            }}
          >
            <Select.Trigger>
              <Select.Value>
                {filters.polygonId ? selectedPolygonName ?? `Полигон #${filters.polygonId}` : 'Все полигоны'}
              </Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="max-h-80 rounded-xl">
              <ListBox>
                <ListBox.Item id={ALL_FILTER_KEY} textValue="Все полигоны">
                  — Все полигоны —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {polygons.map((p) => (
                  <ListBox.Item key={p.id} id={String(p.id)} textValue={p.name}>
                    {p.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Статус весов</Label>
          <Select
            aria-label="Статус весов"
            className="w-full"
            placeholder="Любой статус"
            value={filters.scaleStatus || ALL_FILTER_KEY}
            onChange={(next: Key | null) => {
              const val = next ? String(next) : ALL_FILTER_KEY;
              setFilters((prev) => ({
                ...prev,
                scaleStatus: val === ALL_FILTER_KEY ? '' : val,
              }));
              setPage(1);
            }}
          >
            <Select.Trigger>
              <Select.Value>{selectedScaleLabel ?? 'Все статусы'}</Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="rounded-xl">
              <ListBox>
                <ListBox.Item id={ALL_FILTER_KEY} textValue="Все статусы">
                  — Все статусы —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {SCALE_STATUS_CHOICES.map((choice) => (
                  <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                    {choice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Статус камеры</Label>
          <Select
            aria-label="Статус камеры"
            className="w-full"
            placeholder="Любой статус"
            value={filters.cameraStatus || ALL_FILTER_KEY}
            onChange={(next: Key | null) => {
              const val = next ? String(next) : ALL_FILTER_KEY;
              setFilters((prev) => ({
                ...prev,
                cameraStatus: val === ALL_FILTER_KEY ? '' : val,
              }));
              setPage(1);
            }}
          >
            <Select.Trigger>
              <Select.Value>{selectedCameraLabel ?? 'Все статусы'}</Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover className="rounded-xl">
              <ListBox>
                <ListBox.Item id={ALL_FILTER_KEY} textValue="Все статусы">
                  — Все статусы —
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {CAMERA_STATUS_CHOICES.map((choice) => (
                  <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                    {choice.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Дата от</Label>
          <DocumentsFlowDateFilter
            aria-label="Дата от"
            value={filters.dateFrom}
            onChange={(value) => {
              setFilters((prev) => ({ ...prev, dateFrom: value }));
              setPage(1);
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Дата до</Label>
          <DocumentsFlowDateFilter
            aria-label="Дата до"
            value={filters.dateTo}
            onChange={(value) => {
              setFilters((prev) => ({ ...prev, dateTo: value }));
              setPage(1);
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="border-border bg-surface flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm">
          <span className="text-muted">
            Записей:{' '}
            <strong className="text-foreground tabular-nums">
              {activityPagination.total_items.toLocaleString('ru-RU')}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {hasFilters ? (
            <Button size="sm" variant="tertiary" onPress={handleResetFilters}>
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          ) : null}

          <ButtonIcon
            isPending={activityLoading}
            label="Обновить журнал активности"
            size="md"
            variant="secondary"
            onPress={load}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
        </div>
      </div>

      {activityError ? (
        <p className="text-danger text-sm" role="alert">
          {activityError}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {activityLoading && activity.length === 0 ? (
          <TableSkeleton />
        ) : !activityLoading && activity.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                {hasFilters ? (
                  <FunnelXmark className="size-6" />
                ) : (
                  <ClockArrowRotateLeft className="size-6" />
                )}
              </EmptyState.Media>
              <EmptyState.Title>
                {hasFilters ? 'По фильтрам записей нет' : 'Изменений статуса пока нет'}
              </EmptyState.Title>
              <EmptyState.Description>
                {hasFilters
                  ? 'Измените условия фильтрации или сбросьте фильтры.'
                  : 'Записи появятся автоматически при подключении весовых и изменении статуса камеры или весов.'}
              </EmptyState.Description>
            </EmptyState.Header>
            {hasFilters ? (
              <EmptyState.Content>
                <Button size="sm" variant="secondary" onPress={handleResetFilters}>
                  Сбросить фильтры
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : (
          <Table variant="primary" className="p-0">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content aria-label="Журнал активности полигонов" className="w-full min-w-[820px]">
                <Table.Header
                  className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
                  columns={COLUMNS}
                >
                  {(column) => (
                    <Table.Column
                      id={column.id}
                      className={column.className}
                      isRowHeader={column.id === 'createdAt'}
                    >
                      {column.name}
                    </Table.Column>
                  )}
                </Table.Header>
                <Table.Body>
                  {activity.map((item, idx) => {
                    const scaleMeta = getScaleStatusMeta(item.scale_status);
                    const cameraMeta = getCameraStatusMeta(item.camera_status);
                    const scaleLabel =
                      item.scale_status === 'malfunction' && item.scale_zero_kg !== null
                        ? `${scaleMeta.label} (${formatSignedWeightKg(item.scale_zero_kg)})`
                        : scaleMeta.label;

                    return (
                      <Table.Row
                        key={item.id}
                        id={String(item.id)}
                        className={idx === activity.length - 1 ? '[&_td]:border-b-0' : undefined}
                      >
                        <Table.Cell>
                          <span className="whitespace-nowrap font-mono text-xs tabular-nums">
                            {formatDateTimeRu(item.created_at)}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm font-medium">
                            {item.polygon?.name ?? '—'}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <Chip color={scaleMeta.color} size="sm" variant="soft">
                            <Chip.Label>{scaleLabel}</Chip.Label>
                          </Chip>
                        </Table.Cell>
                        <Table.Cell>
                          <Chip color={cameraMeta.color} size="sm" variant="soft">
                            <Chip.Label>{cameraMeta.label}</Chip.Label>
                          </Chip>
                        </Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        )}
      </div>

      {activityPagination.total_pages > 1 ? (
        <Pagination
          currentPage={activityPagination.current_page}
          isLoading={activityLoading}
          itemsPerPage={activityPagination.items_per_page}
          totalItems={activityPagination.total_items}
          totalPages={activityPagination.total_pages}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}
