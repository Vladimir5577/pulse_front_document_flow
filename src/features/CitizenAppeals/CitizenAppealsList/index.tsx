'use client';

import { ArrowDown, ArrowUp } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Badge, Table } from '@heroui/react';
import { Segment, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  citizenAppealFiltersChanged,
  citizenAppealFiltersReset,
  citizenAppealSortChanged,
} from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type { CitizenAppealSortField } from '@/types/features/citizenAppeals';

import { CallRecordingsModal } from '../CallRecordingsModal';
import { CallsStatsModal } from '../CallsStatsModal';
import { CITIZEN_APPEAL_STATUS_CHOICES } from '../constants';
import { useCitizenAppealsAutoFilter } from '../hooks/useCitizenAppealsAutoFilter';
import { useCitizenAppealsPageUrl, EMPTY_CITIZEN_APPEAL_FILTERS } from '../hooks/useCitizenAppealsPageUrl';
import { Cell } from './Cell';
import { EmptyState } from './EmptyState';
import { Filters } from './Filters';
import { ListSkeleton } from './ListSkeleton';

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
  | 'createdAt';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
  /** API-поле сортировки; колонка становится сортируемой. */
  sortField?: CitizenAppealSortField;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'publicId', name: '№', className: 'w-[150px]' },
  { id: 'applicant', name: 'Заявитель', className: 'w-[220px]' },
  { id: 'appealType', name: 'Тип', className: 'w-[180px]' },
  {
    id: 'createdAt',
    name: 'Подано',
    className: 'w-[120px]',
    sortField: 'id',
  },
  {
    id: 'city',
    name: 'Город',
    className: 'w-[110px]',
    sortField: 'city',
  },
];

type SortDescriptorLike = {
  column: Key;
  direction: 'ascending' | 'descending';
};

type CitizenAppealsListProps = {
  selectedAppealId: number | null;
  onSelectAppeal: (appealId: number) => void;
};

export function CitizenAppealsList({
  selectedAppealId,
  onSelectAppeal,
}: CitizenAppealsListProps) {
  const dispatch = useAppDispatch();
  const { items, pageSize, total, newAppealsCount, sort, loading, error } =
    useAppSelector((state) => state.citizenAppeals);
  const isAdmin = useAppSelector(
    (state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false,
  );
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } =
    useCitizenAppealsAutoFilter();
  const { pageFromUrl, filtersFromUrl, setPageInUrl, setListUrl } =
    useCitizenAppealsPageUrl();
  const [callsStatsOpen, setCallsStatsOpen] = useState(false);
  const [callRecordingsOpen, setCallRecordingsOpen] = useState(false);

  const filtersKey = JSON.stringify(filtersFromUrl);

  useEffect(() => {
    const nextFilters = JSON.parse(filtersKey) as typeof filtersFromUrl;
    dispatch(citizenAppealFiltersChanged(nextFilters));
    void dispatch(fetchCitizenAppealList({ page: pageFromUrl, filters: nextFilters }));
  }, [dispatch, filtersKey, pageFromUrl]);

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  const hasAppliedFilters = Object.values(filters).some(
    (value) => value.trim() !== '',
  );
  const statusTabKey = filters.status || STATUS_ALL_KEY;

  const sortedColumnId = useMemo(
    () => TABLE_COLUMNS.find((column) => column.sortField === sort.field)?.id ?? null,
    [sort.field],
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
      return (
        <EmptyState
          hasAppliedFilters={hasAppliedFilters}
          onResetAll={handleResetAll}
        />
      );
    }

    return (
      <Table
        variant="primary"
        className="lg:h-full lg:min-h-0 lg:[grid-template-rows:minmax(0,1fr)]"
      >
        <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
          <Table.Content
            aria-label="Список обращений граждан"
            className="w-full min-w-[780px]"
            sortDescriptor={sortDescriptor}
            onSortChange={handleSortChange}
          >
            <Table.Header
              className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
              columns={TABLE_COLUMNS}
            >
              {(column) => (
                <Table.Column
                  id={column.id}
                  className={column.className}
                  isRowHeader={column.id === 'publicId'}
                  allowsSorting={Boolean(column.sortField)}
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
                    {TABLE_COLUMNS.map((column) => (
                      <Table.Cell key={column.id} className={column.className}>
                        <Cell columnId={column.id} item={item} />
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
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <Filters
          searchDraft={searchDraft}
          onSearchDraftChange={setSearchDraft}
          filters={filters}
          onFilterPatch={applyFilterPatch}
          loading={loading}
          onRefresh={handleRefresh}
          onOpenCallsStats={() => setCallsStatsOpen(true)}
          onOpenCallRecordings={isAdmin ? () => setCallRecordingsOpen(true) : undefined}
        />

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
      <CallsStatsModal
        isOpen={callsStatsOpen}
        onOpenChange={setCallsStatsOpen}
      />
      {isAdmin ? (
        <CallRecordingsModal
          isOpen={callRecordingsOpen}
          onOpenChange={setCallRecordingsOpen}
        />
      ) : null}
    </div>
  );
}
