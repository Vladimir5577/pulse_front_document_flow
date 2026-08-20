'use client';

import {
  ArrowDown,
  ArrowRotateRight,
  ArrowUp,
  Comment,
  FileText,
  Funnel,
  FunnelXmark,
  Paperclip,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Badge,
  Button,
  Chip,
  Label,
  ListBox,
  Select,
  Skeleton,
  Table,
} from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import {
  cn,
  formatDate,
  formatDateTimeCompact,
  formatDateTimeHumanized,
} from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
  citizenAppealSortChanged,
} from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type {
  CitizenAppealFilters,
  CitizenAppealListItem,
  CitizenAppealSortField,
} from '@/types/features/citizenAppeals';

import { CitizenAppealStatusChip } from './components/CitizenAppealStatusChip';
import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_STATUS_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from './constants';
import { useCitizenAppealsAutoFilter } from './hooks/useCitizenAppealsAutoFilter';
import { useCitizenAppealsPageUrl, EMPTY_CITIZEN_APPEAL_FILTERS } from './hooks/useCitizenAppealsPageUrl';
import { useCitizenAppealsTableBreakpoints } from './hooks/useCitizenAppealsTableBreakpoints';
import { getCitizenAppealCityLabel, getCitizenAppealTypeLabel } from './utils';

const ADVANCED_EMPTY: Pick<
  CitizenAppealFilters,
  'appealType' | 'city' | 'dateFrom' | 'dateTo'
> = {
  appealType: '',
  city: '',
  dateFrom: '',
  dateTo: '',
};

const STATUS_ALL_KEY = 'all';

const STATUS_TABS = [
  { value: STATUS_ALL_KEY, label: 'Все' },
  ...CITIZEN_APPEAL_STATUS_CHOICES.map((choice) => ({
    value: choice.value,
    label: choice.label,
  })),
] as const;

type ColumnId =
  | 'publicId'
  | 'applicant'
  | 'messagePreview'
  | 'media'
  | 'appealType'
  | 'city'
  | 'createdAt';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
  /** Show only when this breakpoint matches (ширина контейнера таблицы). */
  min?: 'sm' | 'md' | 'lg' | 'xl';
  /** API-поле сортировки; колонка становится сортируемой. */
  sortField?: CitizenAppealSortField;
  /**
   * Колонка отображается, только если бэкенд отдаёт соответствующие данные
   * (preview — текст обращения, media — счётчики файлов/комментариев).
   */
  requiresData?: 'preview' | 'media';
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'publicId', name: '№', className: 'w-[150px]' },
  { id: 'applicant', name: 'Заявитель', className: 'w-[220px]' },
  {
    id: 'messagePreview',
    name: 'Текст',
    className: 'min-w-0',
    requiresData: 'preview',
  },
  {
    id: 'media',
    name: '',
    className: 'w-[72px]',
    min: 'md',
    requiresData: 'media',
  },
  { id: 'appealType', name: 'Тип', className: 'w-[180px]', min: 'md' },
  {
    id: 'createdAt',
    name: 'Подано',
    className: 'w-[120px]',
    min: 'lg',
    sortField: 'id',
  },
  {
    id: 'city',
    name: 'Город',
    className: 'w-[110px]',
    min: 'xl',
    sortField: 'city',
  },
];

type SortDescriptorLike = {
  column: Key;
  direction: 'ascending' | 'descending';
};

type CitizenAppealsListProps = {
  /** Показать все колонки независимо от ширины (мобильный режим, таблица скроллится горизонтально). */
  forceAllColumns?: boolean;
  selectedAppealId: number | null;
  onSelectAppeal: (appealId: number) => void;
};

type FilterChip = {
  key: keyof typeof ADVANCED_EMPTY;
  label: string;
};

const FILTER_CLEAR_OPTION = { value: '', label: '— Все —' };

function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Select
      className="w-full"
      placeholder="Выберите"
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item
            id={FILTER_CLEAR_OPTION.value}
            textValue={FILTER_CLEAR_OPTION.label}
          >
            {FILTER_CLEAR_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item
              key={choice.value}
              id={choice.value}
              textValue={choice.label}
            >
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-12 rounded" />
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-36 max-w-full rounded" />
          </div>
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function getAppealMessagePreview(item: CitizenAppealListItem): string {
  return (item.messagePreview ?? item.message ?? '').trim();
}

function renderCell(columnId: ColumnId, item: CitizenAppealListItem) {
  switch (columnId) {
    case 'publicId':
      return (
        <span className="flex items-center gap-1.5">
          <span className="text-foreground font-mono font-bold mr-1">
            {item.publicId}
          </span>
          <CitizenAppealStatusChip
            status={item.status}
            statusLabel={item.statusLabel}
          />
        </span>
      );
    case 'applicant':
      return (
        <span className="block truncate font-medium" title={item.fio}>
          {item.fio}
        </span>
      );
    case 'messagePreview': {
      const preview = getAppealMessagePreview(item);
      return (
        <span
          className="text-muted block truncate text-sm"
          title={preview || undefined}
        >
          {preview}
        </span>
      );
    }
    case 'media': {
      const filesCount = item.filesCount ?? 0;
      const commentsCount = item.commentsCount ?? 0;
      return (
        <span className="text-muted flex items-center gap-2 text-xs">
          {filesCount > 0 ? (
            <span
              className="flex items-center gap-0.5"
              title={`Файлы: ${filesCount}`}
            >
              <Paperclip className="size-3.5" />
              {filesCount}
            </span>
          ) : null}
          {commentsCount > 0 ? (
            <span
              className="flex items-center gap-0.5"
              title={`Комментарии: ${commentsCount}`}
            >
              <Comment className="size-3.5" />
              {commentsCount}
            </span>
          ) : null}
        </span>
      );
    }
    case 'appealType': {
      const typeLabel = getCitizenAppealTypeLabel(item);
      return (
        <span className="block truncate text-sm" title={typeLabel}>
          {typeLabel}
        </span>
      );
    }
    case 'city':
      return (
        <span className="text-muted text-sm">
          {getCitizenAppealCityLabel(item.city)}
        </span>
      );
    case 'createdAt':
      return (
        <span
          className="text-muted whitespace-nowrap text-xs"
          title={formatDateTimeHumanized(item.createdAt)}
        >
          {formatDateTimeCompact(item.createdAt)}
        </span>
      );
  }
}

function buildFilterChips(filters: CitizenAppealFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.appealType) {
    const typeLabel =
      CITIZEN_APPEAL_TYPE_CHOICES.find((c) => c.value === filters.appealType)
        ?.label ?? filters.appealType;
    chips.push({ key: 'appealType', label: `Тип: ${typeLabel}` });
  }
  if (filters.city) {
    chips.push({
      key: 'city',
      label: `Город: ${getCitizenAppealCityLabel(filters.city)}`,
    });
  }
  if (filters.dateFrom) {
    chips.push({
      key: 'dateFrom',
      label: `Дата от: ${formatDate(filters.dateFrom)}`,
    });
  }
  if (filters.dateTo) {
    chips.push({
      key: 'dateTo',
      label: `Дата до: ${formatDate(filters.dateTo)}`,
    });
  }

  return chips;
}

export function CitizenAppealsList({
  forceAllColumns = false,
  selectedAppealId,
  onSelectAppeal,
}: CitizenAppealsListProps) {
  const dispatch = useAppDispatch();
  const { items, pageSize, total, newAppealsCount, sort, loading, error } =
    useAppSelector((state) => state.citizenAppeals);
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } =
    useCitizenAppealsAutoFilter();
  const { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl } =
    useCitizenAppealsPageUrl();
  const { ref: containerRef, ...breakpoints } =
    useCitizenAppealsTableBreakpoints<HTMLDivElement>();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtersKey = JSON.stringify(filtersFromUrl);

  useEffect(() => {
    const nextFilters = JSON.parse(filtersKey) as typeof filtersFromUrl;
    dispatch(citizenAppealFiltersChanged(nextFilters));
    void dispatch(fetchCitizenAppealList({ page: pageFromUrl, filters: nextFilters }));
  }, [dispatch, filtersKey, pageFromUrl]);

  const hasMessagePreview = useMemo(
    () => items.some((item) => getAppealMessagePreview(item).length > 0),
    [items],
  );
  const hasMediaCounters = useMemo(
    () =>
      items.some(
        (item) =>
          (item.filesCount ?? 0) > 0 || (item.commentsCount ?? 0) > 0,
      ),
    [items],
  );

  const columns = useMemo(
    () =>
      TABLE_COLUMNS.filter((column) => {
        if (column.requiresData === 'preview' && !hasMessagePreview) {
          return false;
        }
        if (column.requiresData === 'media' && !hasMediaCounters) {
          return false;
        }
        if (forceAllColumns) return true;
        if (!column.min) return true;
        if (column.min === 'sm') return breakpoints.isSm;
        if (column.min === 'md') return breakpoints.isMd;
        if (column.min === 'lg') return breakpoints.isLg;
        return breakpoints.isXl;
      }),
    [
      breakpoints.isLg,
      breakpoints.isMd,
      breakpoints.isSm,
      breakpoints.isXl,
      forceAllColumns,
      hasMediaCounters,
      hasMessagePreview,
    ],
  );

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const filterChips = useMemo(() => buildFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;
  const panelOpen = filtersOpen || advancedCount > 0;
  const hasAppliedFilters = Object.values(filters).some(
    (value) => value.trim() !== '',
  );
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const sortedColumnId = useMemo(
    () => columns.find((column) => column.sortField === sort.field)?.id ?? null,
    [columns, sort.field],
  );
  const sortDescriptor = useMemo(
    () =>
      sortedColumnId
        ? {
          column: sortedColumnId,
          direction:
              sort.order === 'asc'
                ? ('ascending' as const)
                : ('descending' as const),
        }
        : undefined,
    [sortedColumnId, sort.order],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageInUrl(nextPage);
    },
    [setPageInUrl],
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchCitizenAppealList({ page: pageFromUrl }));
  }, [dispatch, pageFromUrl]);

  const handleSortChange = useCallback(
    (descriptor: SortDescriptorLike) => {
      const column = TABLE_COLUMNS.find((c) => c.id === descriptor.column);
      if (!column?.sortField) return;
      dispatch(
        citizenAppealSortChanged({
          field: column.sortField,
          order: descriptor.direction === 'ascending' ? 'asc' : 'desc',
        }),
      );
      setPageInUrl(1);
      void dispatch(fetchCitizenAppealList({ page: 1 }));
    },
    [dispatch, setPageInUrl],
  );

  const handleStatusChange = useCallback(
    (key: Key) => {
      const next = String(key) === STATUS_ALL_KEY ? '' : String(key);
      if (next !== filters.status) applyFilterPatch({ status: next });
    },
    [applyFilterPatch, filters.status],
  );

  const handleResetAdvanced = useCallback(() => {
    applyFilterPatch(ADVANCED_EMPTY);
  }, [applyFilterPatch]);

  const handleToggleFilters = useCallback(() => {
    if (!panelOpen) {
      setFiltersOpen(true);
      return;
    }

    setFiltersOpen(false);
    if (advancedCount === 0) return;
    handleResetAdvanced();
  }, [advancedCount, handleResetAdvanced, panelOpen]);

  const handleResetAll = useCallback(() => {
    setSearchDraft('');
    dispatch(citizenAppealFiltersReset());
    setListUrl(EMPTY_CITIZEN_APPEAL_FILTERS, 1);
  }, [dispatch, setListUrl, setSearchDraft]);

  const tableBody = useMemo(() => {
    if (loading && items.length === 0) {
      return <ListSkeleton />;
    }

    if (!loading && items.length === 0) {
      if (hasAppliedFilters) {
        return (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <FunnelXmark className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>Ничего не найдено</EmptyState.Title>
              <EmptyState.Description>
                По текущим фильтрам обращения отсутствуют. Попробуйте изменить
                условия поиска.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button
                variant="secondary"
                size="sm"
                onPress={handleResetAll}
              >
                Сбросить фильтры
              </Button>
            </EmptyState.Content>
          </EmptyState>
        );
      }

      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>Обращений пока нет</EmptyState.Title>
            <EmptyState.Description>
              Новые обращения граждан появятся здесь автоматически после
              подачи.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table
        variant="primary"
        className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
      >
        <Table.ScrollContainer
          className={cn(
            'lg:max-h-full lg:overflow-y-auto',
            forceAllColumns && 'overflow-x-auto',
          )}
        >
          <Table.Content
            aria-label="Список обращений граждан"
            className={cn('w-full', forceAllColumns ? 'min-w-[960px]' : 'min-w-0')}
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header
              className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
              columns={columns}
            >
              {(column) => (
                <Table.Column
                  id={column.id}
                  className={column.className}
                  isRowHeader={column.id === 'publicId'}
                  allowsSorting={Boolean(column.sortField)}
                  aria-label={
                    column.id === 'media' ? 'Файлы и комментарии' : undefined
                  }
                >
                  {column.sortField ? (
                    <span className="inline-flex items-center gap-1">
                      {column.name}
                      {sortedColumnId === column.id ? (
                        sort.order === 'asc' ? (
                          <ArrowUp className="size-3" />
                        ) : (
                          <ArrowDown className="size-3" />
                        )
                      ) : null}
                    </span>
                  ) : (
                    column.name
                  )}
                </Table.Column>
              )}
            </Table.Header>
            <Table.Body>
              {items.map((item, index) => {
                const isSelected = item.id === selectedAppealId;
                return (
                  <Table.Row
                    key={item.id}
                    id={String(item.id)}
                    className={[
                      'cursor-pointer',
                      isSelected
                        ? '[&_td]:!bg-accent/15 hover:[&_td]:!bg-accent/20'
                        : '',
                      index === items.length - 1 ? '[&_td]:border-b-0' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onAction={() => onSelectAppeal(item.id)}
                  >
                    {columns.map((column) => (
                      <Table.Cell key={column.id} className={column.className}>
                        {renderCell(column.id, item)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    );
  }, [
    columns,
    forceAllColumns,
    hasAppliedFilters,
    handleResetAll,
    handleSortChange,
    items,
    loading,
    onSelectAppeal,
    selectedAppealId,
    sort.order,
    sortDescriptor,
    sortedColumnId,
  ]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
        selectedAppealId != null && 'lg:pe-0',
      )}
    >
      <Widget
        className={cn(
          'flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden',
          selectedAppealId != null && 'rounded-e-none',
        )}
      >
        <div
          id="tour-citizen-appeals-filters"
          className="flex shrink-0 flex-wrap items-center gap-2"
        >
          <div className="w-full min-w-0 sm:w-64">
            <DocumentsFlowTextFilter
              aria-label="Поиск по обращениям"
              placeholder="ФИО или адрес"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
          <div className="relative shrink-0">
            <ButtonIcon
              label={panelOpen ? 'Сбросить фильтры' : 'Фильтры'}
              size="md"
              variant={panelOpen ? 'secondary' : 'ghost'}
              onPress={handleToggleFilters}
            >
              {panelOpen ? (
                <FunnelXmark className="text-accent size-4" />
              ) : (
                <Funnel className="text-accent size-4" />
              )}
            </ButtonIcon>
            {advancedCount > 0 ? (
              <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
                {advancedCount}
              </span>
            ) : null}
          </div>
          <ButtonIcon
            label="Обновить список"
            size="md"
            variant="secondary"
            isPending={loading}
            onPress={handleRefresh}
          >
            <ArrowRotateRight className="size-4" />
          </ButtonIcon>
          <p className="text-muted hidden min-w-0 text-sm lg:ms-auto lg:block">
            Всего: {total}
          </p>
        </div>

        {panelOpen ? (
          <div className="flex shrink-0 flex-col gap-3">
            <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-4">
              <FilterSelect
                label="Тип"
                value={filters.appealType}
                choices={CITIZEN_APPEAL_TYPE_CHOICES}
                onChange={(appealType) => applyFilterPatch({ appealType })}
              />
              <FilterSelect
                label="Город"
                value={filters.city}
                choices={CITIZEN_APPEAL_CITY_CHOICES}
                onChange={(city) => applyFilterPatch({ city })}
              />
              <div className="flex flex-col gap-1.5">
                <Label>Дата от</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата от"
                  value={filters.dateFrom}
                  onChange={(dateFrom) => applyFilterPatch({ dateFrom })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Дата до</Label>
                <DocumentsFlowDateFilter
                  aria-label="Дата до"
                  value={filters.dateTo}
                  onChange={(dateTo) => applyFilterPatch({ dateTo })}
                />
              </div>
            </div>

            {advancedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <Chip
                    key={chip.key}
                    color="accent"
                    size="sm"
                    variant="soft"
                    className="max-w-full pe-1"
                  >
                    <Chip.Label className="truncate">{chip.label}</Chip.Label>
                    <ButtonIcon
                      label={`Убрать фильтр: ${chip.label}`}
                      className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                      size="sm"
                      variant="ghost"
                      onPress={() => applyFilterPatch({ [chip.key]: '' })}
                    >
                      <Xmark className="size-3" />
                    </ButtonIcon>
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div id="tour-citizen-appeals-status-tabs" className="shrink-0">
          <Segment
            aria-label="Фильтр по статусу"
            className="w-full"
            selectedKey={statusTabKey}
            size="sm"
            onSelectionChange={handleStatusChange}
          >
            {STATUS_TABS.map((tab) => (
              <Segment.Item
                key={tab.value}
                className="min-w-fit flex-1"
                id={tab.value}
              >
                <span className="inline-flex items-center gap-1.5">
                  {tab.label}
                  {tab.value === 'new' && newAppealsCount > 0 ? (
                    <Badge
                      className="static transform-none font-semibold tabular-nums"
                      color="danger"
                      size="sm"
                    >
                      {newAppealsCount}
                    </Badge>
                  ) : null}
                </span>
              </Segment.Item>
            ))}
          </Segment>
        </div>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div
          id="tour-citizen-appeals-table"
          className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
        >
          {tableBody}
        </div>

        {totalPages > 1 ? (
          <Pagination
            currentPage={pageFromUrl}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
