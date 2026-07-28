'use client';

import { FileText, FunnelXmark } from '@gravity-ui/icons';
import { Button, Skeleton, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback } from 'react';

import {
  formatDateTimeCompact,
  formatDateTimeHumanized,
} from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { contractApplicationFiltersReset } from '@/redux/contractApplications/contractApplicationsSlice';
import { fetchContractApplicationList } from '@/redux/contractApplications/contractApplicationsThunk';
import type {
  ContractApplicationFilters,
  ContractApplicationListItem,
} from '@/types/features/contractApplications';

import { ContractApplicationStatusChip } from '../components/ContractApplicationStatusChip';
import { useContractApplicationsPageUrl } from '../hooks/useContractApplicationsPageUrl';

const EMPTY_FILTERS: ContractApplicationFilters = {
  search: '',
  status: '',
  consumerType: '',
  dateFrom: '',
  dateTo: '',
};

type ColumnId =
  | 'publicId'
  | 'consumerType'
  | 'consumerName'
  | 'status'
  | 'createdAt';

type TableColumn = {
  id: ColumnId;
  name: string;
  className: string;
};

const TABLE_COLUMNS: TableColumn[] = [
  { id: 'publicId', name: '№', className: 'w-[50px]' },
  { id: 'consumerType', name: 'Тип', className: 'w-[170px]' },
  { id: 'consumerName', name: 'Наименование', className: 'w-full' },
  { id: 'status', name: 'Статус', className: 'w-[170px]' },
  { id: 'createdAt', name: 'Дата', className: 'w-[130px]' },
];

type ContractApplicationsListTableProps = {
  selectedApplicationId: number | null;
  onSelectApplication: (applicationId: number) => void;
};

function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-2 py-3" aria-hidden>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 py-2.5">
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="h-4 w-48 max-w-full flex-1 rounded" />
          <Skeleton className="hidden h-6 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

function renderCell(columnId: ColumnId, item: ContractApplicationListItem) {
  switch (columnId) {
    case 'publicId':
      return (
        <span className="text-muted font-mono text-xs">{item.publicId}</span>
      );
    case 'consumerType':
      return (
        <span className="text-muted text-sm whitespace-normal break-words">
          {item.consumerTypeLabel}
        </span>
      );
    case 'consumerName':
      return (
        <span className="whitespace-normal break-words font-medium">
          {item.consumerName}
        </span>
      );
    case 'status':
      return (
        <ContractApplicationStatusChip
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

export function ContractApplicationsListTable({
  selectedApplicationId,
  onSelectApplication,
}: ContractApplicationsListTableProps) {
  const dispatch = useAppDispatch();
  const { items, filters, loading } = useAppSelector(
    (state) => state.contractApplications,
  );
  const { pageFromUrl, setPageInUrl } = useContractApplicationsPageUrl();

  const hasAppliedFilters = Object.values(filters).some(
    (value) => value.trim() !== '',
  );

  const handleResetAll = useCallback(() => {
    dispatch(contractApplicationFiltersReset());
    if (pageFromUrl <= 1) {
      void dispatch(
        fetchContractApplicationList({ page: 1, filters: EMPTY_FILTERS }),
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
              По текущим фильтрам заявки отсутствуют. Попробуйте изменить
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
            <FileText className="size-6" />
          </EmptyState.Media>
          <EmptyState.Title>Заявок пока нет</EmptyState.Title>
          <EmptyState.Description>
            Новые заявки на заключение договора появятся здесь.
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
          aria-label="Список заявок на заключение договора"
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
                isRowHeader={column.id === 'consumerName'}
              >
                {column.name}
              </Table.Column>
            )}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => {
              const isSelected = item.id === selectedApplicationId;
              return (
                <Table.Row
                  key={item.id}
                  id={String(item.id)}
                  className={[
                    'cursor-pointer',
                    isSelected
                      ? '[&_td]:!bg-accent/7 hover:[&_td]:!bg-accent/7'
                      : '',
                    index === items.length - 1 ? '[&_td]:border-b-0' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onAction={() => onSelectApplication(item.id)}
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
