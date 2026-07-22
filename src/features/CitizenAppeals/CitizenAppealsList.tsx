'use client';

import {
  ArrowRotateRight,
  FileText,
  Funnel,
  FunnelXmark,
  Xmark,
} from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Avatar,
  Button,
  Chip,
  Label,
  ListBox,
  Select,
  Skeleton,
  Table,
} from '@heroui/react';
import { EmptyState, Segment, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { citizenAppealFiltersReset } from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type {
  CitizenAppealFilters,
  CitizenAppealListItem,
} from '@/types/features/citizenAppeals';

import { CitizenAppealStatusChip } from './CitizenAppealStatusChip';
import {
  CITIZEN_APPEAL_CITY_CHOICES,
  CITIZEN_APPEAL_STATUS_CHOICES,
  CITIZEN_APPEAL_TYPE_CHOICES,
} from './constants';
import { useCitizenAppealsAutoFilter } from './useCitizenAppealsAutoFilter';
import { getCitizenAppealCityLabel, getCitizenAppealInitials } from './utils';

const EMPTY_FILTERS: CitizenAppealFilters = {
  search: '',
  status: '',
  city: '',
  appealType: '',
  dateFrom: '',
  dateTo: '',
};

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
  | 'appealType'
  | 'city'
  | 'status'
  | 'createdAt';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
  /** Show only when this breakpoint matches (viewport). */
  min?: 'sm' | 'md' | 'lg' | 'xl';
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'publicId', name: '№', className: 'w-[72px]' },
  { id: 'applicant', name: 'Заявитель', className: 'min-w-0' },
  { id: 'status', name: 'Статус', className: 'w-[130px]', min: 'sm' },
  { id: 'appealType', name: 'Тип', className: 'min-w-[140px]', min: 'md' },
  { id: 'city', name: 'Город', className: 'min-w-[110px]', min: 'lg' },
  { id: 'createdAt', name: 'Подано', className: 'min-w-[140px]', min: 'xl' },
];

type CitizenAppealsListProps = {
  detailPanelToggle?: ReactNode;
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
      placeholder="Выберите элемент"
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

function renderCell(columnId: ColumnId, item: CitizenAppealListItem) {
  switch (columnId) {
    case 'publicId':
      return (
        <span className="text-muted font-mono text-xs">{item.publicId}</span>
      );
    case 'applicant':
      return (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar size="sm" className="shrink-0">
            <Avatar.Fallback>
              {getCitizenAppealInitials(item.fio)}
            </Avatar.Fallback>
          </Avatar>
          <span className="truncate font-medium">{item.fio}</span>
        </div>
      );
    case 'appealType':
      return <span className="text-sm">{item.appealTypeLabel}</span>;
    case 'city':
      return (
        <span className="text-muted text-sm">
          {getCitizenAppealCityLabel(item.city)}
        </span>
      );
    case 'status':
      return (
        <CitizenAppealStatusChip
          status={item.status}
          statusLabel={item.statusLabel}
        />
      );
    case 'createdAt':
      return (
        <span className="text-muted text-xs">
          {formatDateTimeHumanized(item.createdAt)}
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
  detailPanelToggle,
  selectedAppealId,
  onSelectAppeal,
}: CitizenAppealsListProps) {
  const dispatch = useAppDispatch();
  const { items, page, pageSize, total, loading, error } = useAppSelector(
    (state) => state.citizenAppeals,
  );
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } =
    useCitizenAppealsAutoFilter();
  const breakpoints = useDocumentsFlowBreakpoints();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const columns = useMemo(
    () =>
      TABLE_COLUMNS.filter((column) => {
        if (!column.min) return true;
        if (column.min === 'sm') return breakpoints.isSm;
        if (column.min === 'md') return breakpoints.isMd;
        if (column.min === 'lg') return breakpoints.isLg;
        return breakpoints.isXl;
      }),
    [breakpoints.isLg, breakpoints.isMd, breakpoints.isSm, breakpoints.isXl],
  );

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const filterChips = useMemo(() => buildFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;
  const hasAppliedFilters = Object.values(filters).some(
    (value) => value.trim() !== '',
  );
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchCitizenAppealList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleRefresh = useCallback(() => {
    void dispatch(fetchCitizenAppealList());
  }, [dispatch]);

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

  const handleResetAll = useCallback(() => {
    setSearchDraft('');
    dispatch(citizenAppealFiltersReset());
    void dispatch(
      fetchCitizenAppealList({ page: 1, filters: EMPTY_FILTERS }),
    );
  }, [dispatch, setSearchDraft]);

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
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Список обращений граждан"
            className="w-full min-w-0"
          >
            <Table.Header columns={columns}>
              {(column) => (
                <Table.Column
                  id={column.id}
                  className={column.className}
                  isRowHeader={column.id === 'publicId'}
                >
                  {column.name}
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
                      isSelected ? 'bg-accent/10' : '',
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
    hasAppliedFilters,
    handleResetAll,
    items,
    loading,
    onSelectAppeal,
    selectedAppealId,
  ]);

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:pe-0">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
          <div className="hidden min-w-0 lg:block">
            <p className="text-muted text-sm">Всего: {total}</p>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
            <div className="w-full min-w-0 sm:w-64">
              <DocumentsFlowTextFilter
                aria-label="Поиск по обращениям"
                placeholder="ФИО, адрес или текст"
                value={searchDraft}
                onChange={setSearchDraft}
              />
            </div>
            <div className="relative shrink-0">
              <ButtonIcon
                label="Фильтры"
                size="md"
                variant={filtersOpen ? 'secondary' : 'ghost'}
                onPress={() => setFiltersOpen((open) => !open)}
              >
                <Funnel className="text-accent size-4" />
              </ButtonIcon>
              {advancedCount > 0 ? (
                <span className="bg-accent text-accent-foreground pointer-events-none absolute -top-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-semibold">
                  {advancedCount}
                </span>
              ) : null}
            </div>
            <ButtonIcon
              label={advancedCount > 0 ? 'Сбросить всё' : 'Обновить список'}
              size="md"
              variant="secondary"
              isPending={loading}
              onPress={
                advancedCount > 0 ? handleResetAdvanced : handleRefresh
              }
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
            {detailPanelToggle}
          </div>
        </div>

        {filtersOpen || advancedCount > 0 ? (
          <div className="flex shrink-0 flex-col gap-3">
            {filtersOpen ? (
              <div className="border-border bg-default/30 grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2 xl:grid-cols-4">
                <FilterSelect
                  label="Тип обращения"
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
            ) : null}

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

        <Segment
          aria-label="Фильтр по статусу"
          className="w-full shrink-0"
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
              {tab.label}
            </Segment.Item>
          ))}
        </Segment>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {tableBody}
        </div>

        {!loading && items.length > 0 ? (
          <Pagination
            currentPage={page}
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
