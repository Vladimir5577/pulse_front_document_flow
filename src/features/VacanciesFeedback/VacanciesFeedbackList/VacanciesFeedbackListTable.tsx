'use client';

import { Briefcase, FunnelXmark } from '@gravity-ui/icons';
import { Button, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback } from 'react';

import {
  formatDateTimeCompact,
  formatDateTimeHumanized,
} from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { vacancyFeedbackFiltersReset } from '@/redux/vacanciesFeedback/vacanciesFeedbackSlice';
import { fetchVacancyFeedbackList } from '@/redux/vacanciesFeedback/vacanciesFeedbackThunk';
import type {
  VacancyFeedbackFilters,
  VacancyFeedbackListItem,
} from '@/types/features/vacanciesFeedback';

import { VacancyFeedbackStatusChip } from '../components/VacancyFeedbackStatusChip';
import { useVacanciesFeedbackPageUrl } from '../hooks/useVacanciesFeedbackPageUrl';

const EMPTY_FILTERS: VacancyFeedbackFilters = {
  search: '',
  status: '',
  vacancyId: '',
  dateFrom: '',
  dateTo: '',
};

type ColumnId = 'id' | 'fio' | 'vacancy' | 'status' | 'createdAt';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'id', name: 'ID', className: 'w-[40px] !px-0 overflow-hidden text-center' },
  { id: 'fio', name: 'ФИО', className: 'w-[220px]' },
  { id: 'vacancy', name: 'Вакансия', className: 'w-full' },
  { id: 'status', name: 'Статус', className: 'w-[100px]' },
  { id: 'createdAt', name: 'Дата', className: 'w-[130px]' },
];

type VacanciesFeedbackListTableProps = {
  selectedFeedbackId: number | null;
  onSelectFeedback: (feedbackId: number) => void;
};

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-10 rounded" />
          <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function renderCell(columnId: ColumnId, item: VacancyFeedbackListItem) {
  switch (columnId) {
    case 'id':
      return <span className="text-muted font-mono text-xs">{item.id}</span>;
    case 'fio':
      return (
        <span className="whitespace-normal break-words font-medium">
          {item.fio}
        </span>
      );
    case 'vacancy':
      return (
        <span
          className="text-muted block whitespace-normal break-words text-sm"
          title={`#${item.vacancyId}`}
        >
          {item.vacancyTitleSnapshot}
        </span>
      );
    case 'status':
      return (
        <VacancyFeedbackStatusChip
          status={item.status}
          statusLabel={item.statusLabel}
        />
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

export function VacanciesFeedbackListTable({
  selectedFeedbackId,
  onSelectFeedback,
}: VacanciesFeedbackListTableProps) {
  const dispatch = useAppDispatch();
  const { items, filters, loading } = useAppSelector(
    (state) => state.vacanciesFeedback,
  );
  const { pageFromUrl, setPageInUrl } = useVacanciesFeedbackPageUrl();

  const hasAppliedFilters = Object.values(filters).some(
    (value) => value.trim() !== '',
  );

  const handleResetAll = useCallback(() => {
    dispatch(vacancyFeedbackFiltersReset());
    if (pageFromUrl <= 1) {
      void dispatch(
        fetchVacancyFeedbackList({ page: 1, filters: EMPTY_FILTERS }),
      );
      return;
    }
    setPageInUrl(1);
  }, [dispatch, pageFromUrl, setPageInUrl]);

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
              По текущим фильтрам отклики отсутствуют. Попробуйте изменить
              условия поиска.
            </EmptyState.Description>
          </EmptyState.Header>
          <EmptyState.Content>
            <Button variant="secondary" size="sm" onPress={handleResetAll}>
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
            <Briefcase className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Откликов пока нет</EmptyState.Title>
          <EmptyState.Description>
            Новые отклики появятся здесь после подачи заявок.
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
      <Table.ScrollContainer className="overflow-x-auto lg:max-h-full lg:overflow-y-auto">
        <Table.Content
          aria-label="Список откликов на вакансии"
          className="w-full min-w-[640px] table-fixed"
        >
          <Table.Header
            className="[&_th]:bg-surface-secondary [&_th]:sticky [&_th]:top-0 [&_th]:z-10"
            columns={TABLE_COLUMNS}
          >
            {(column) => (
              <Table.Column
                id={column.id}
                className={column.className}
                isRowHeader={column.id === 'fio'}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = item.id === selectedFeedbackId;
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
                  onAction={() => onSelectFeedback(item.id)}
                >
                  {TABLE_COLUMNS.map((column) => (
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
}
