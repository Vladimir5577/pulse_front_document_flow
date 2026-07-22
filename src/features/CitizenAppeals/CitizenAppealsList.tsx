'use client';

import { FileText, FunnelXmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Avatar,
  Button,
  ListBox,
  Select,
  Skeleton,
  Table,
} from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { DocumentsFlowDateFilter } from '@/features/DocumentsFlow/DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { useDocumentsFlowBreakpoints } from '@/features/DocumentsFlow/DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { citizenAppealFiltersReset } from '@/redux/citizenAppeals/citizenAppealsSlice';
import { fetchCitizenAppealList } from '@/redux/citizenAppeals/citizenAppealsThunk';
import type { CitizenAppealFilters, CitizenAppealListItem } from '@/types/features/citizenAppeals';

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

const ALL_OPTION = { value: '', label: 'Все' };

type ColumnId = 'publicId' | 'applicant' | 'appealType' | 'city' | 'status' | 'createdAt';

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
      placeholder={label}
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          <ListBox.Item id={ALL_OPTION.value} textValue={ALL_OPTION.label}>
            {ALL_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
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
      return <span className="text-muted font-mono text-xs">{item.publicId}</span>;
    case 'applicant':
      return (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar size="sm" className="shrink-0">
            <Avatar.Fallback>{getCitizenAppealInitials(item.fio)}</Avatar.Fallback>
          </Avatar>
          <span className="truncate font-medium">{item.fio}</span>
        </div>
      );
    case 'appealType':
      return <span className="text-sm">{item.appealTypeLabel}</span>;
    case 'city':
      return <span className="text-muted text-sm">{getCitizenAppealCityLabel(item.city)}</span>;
    case 'status':
      return <CitizenAppealStatusChip status={item.status} statusLabel={item.statusLabel} />;
    case 'createdAt':
      return (
        <span className="text-muted text-xs">{formatDateTimeHumanized(item.createdAt)}</span>
      );
  }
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
  const { searchDraft, setSearchDraft, filters, applyFilterPatch } = useCitizenAppealsAutoFilter();
  const breakpoints = useDocumentsFlowBreakpoints();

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
  const hasAppliedFilters = Object.values(filters).some((value) => value.trim() !== '');

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchCitizenAppealList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleResetFilters = useCallback(() => {
    dispatch(citizenAppealFiltersReset());
    void dispatch(fetchCitizenAppealList({ page: 1, filters: EMPTY_FILTERS }));
  }, [dispatch]);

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
                По текущим фильтрам обращения отсутствуют. Попробуйте изменить условия поиска.
              </EmptyState.Description>
            </EmptyState.Header>
            <EmptyState.Content>
              <Button variant="secondary" size="sm" onPress={handleResetFilters}>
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
              Новые обращения граждан появятся здесь автоматически после подачи.
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <Table variant="primary">
        <Table.ScrollContainer>
          <Table.Content aria-label="Список обращений граждан" className="w-full min-w-0">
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
  }, [columns, hasAppliedFilters, handleResetFilters, items, loading, onSelectAppeal, selectedAppealId]);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-4 lg:pe-0">
      {detailPanelToggle ? (
        <div className="relative z-20 mb-2 flex shrink-0 justify-end">{detailPanelToggle}</div>
      ) : null}

      <Widget className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        {/* Viewport ≠ list panel width under split — keep max 2 cols. */}
        <div className="grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <DocumentsFlowTextFilter
            aria-label="Поиск по обращениям"
            placeholder="ФИО, адрес или текст"
            value={searchDraft}
            onChange={setSearchDraft}
          />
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
          <FilterSelect
            label="Статус"
            value={filters.status}
            choices={CITIZEN_APPEAL_STATUS_CHOICES}
            onChange={(status) => applyFilterPatch({ status })}
          />
          <DocumentsFlowDateFilter
            aria-label="Дата от"
            value={filters.dateFrom}
            onChange={(dateFrom) => applyFilterPatch({ dateFrom })}
          />
          <DocumentsFlowDateFilter
            aria-label="Дата до"
            value={filters.dateTo}
            onChange={(dateTo) => applyFilterPatch({ dateTo })}
          />
        </div>

        {error ? (
          <p className="text-danger shrink-0 text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <div className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto">{tableBody}</div>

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
