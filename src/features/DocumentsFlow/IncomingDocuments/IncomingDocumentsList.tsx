'use client';

import { ArrowRotateRight, File, Funnel, Xmark } from '@gravity-ui/icons';
import { Chip, Label } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { TableSkeleton } from '@/components/TableSkeleton';
import { cn, formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';
import type { IncomingDocumentsFilters } from '@/types/features/documentsFlow';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { INCOMING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/incomingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowDateFilter } from '../DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import {
  type IncomingAdvancedFilterKey,
  useIncomingDocumentsAutoFilter,
} from './useIncomingDocumentsAutoFilter';

type IncomingDocumentsListProps = {
  detailPanelToggle?: ReactNode;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
};

type FilterChip = {
  key: IncomingAdvancedFilterKey;
  label: string;
};

function buildAdvancedFilterChips(filters: IncomingDocumentsFilters): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.creator.trim()) {
    chips.push({ key: 'creator', label: `Автор: ${filters.creator.trim()}` });
  }
  if (filters.createdFrom) {
    chips.push({
      key: 'createdFrom',
      label: `Дата от: ${formatDate(filters.createdFrom)}`,
    });
  }
  if (filters.createdTo) {
    chips.push({
      key: 'createdTo',
      label: `Дата до: ${formatDate(filters.createdTo)}`,
    });
  }

  return chips;
}

export function IncomingDocumentsList({
  detailPanelToggle,
  selectedDocumentId,
  onSelectDocument,
}: IncomingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const { items, pagination, loading, error, page } = useAppSelector(
    (state) => state.documentsFlow.inDocuments,
  );

  const {
    filters,
    nameDraft,
    setNameDraft,
    creatorDraft,
    setCreatorDraft,
    createdFrom,
    createdTo,
    handleCreatedFromChange,
    handleCreatedToChange,
    handleRefresh,
    handleResetAdvanced,
    clearAdvancedField,
  } = useIncomingDocumentsAutoFilter();

  const [filtersOpen, setFiltersOpen] = useState(false);

  const filterChips = useMemo(() => buildAdvancedFilterChips(filters), [filters]);
  const advancedCount = filterChips.length;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setIncomingPage(nextPage));
      void dispatch(fetchIncomingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    const row = items.find((item) => item.document?.id === selectedDocumentId);
    return row ? new Set([row.recipientId]) : new Set<string | number>();
  }, [items, selectedDocumentId]);

  const disabledKeys = useMemo(
    () => items.filter((item) => item.document?.id == null).map((item) => item.recipientId),
    [items],
  );

  const handleRowSelect = useCallback(
    (key: string | number) => {
      const row = items.find((item) => String(item.recipientId) === String(key));
      const docId = row?.document?.id;
      if (docId != null) onSelectDocument(docId);
    },
    [items, onSelectDocument],
  );

  const breakpoints = useDocumentsFlowBreakpoints();
  const columns = useVisibleDocumentsFlowColumns(INCOMING_DOCUMENTS_GRID_COLUMNS, breakpoints);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:pe-0">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div
          id="tour-incoming-filters"
          className="flex shrink-0 flex-wrap items-start justify-between gap-3"
        >
          <div className="hidden min-w-0 lg:block">
            <p className="text-muted text-sm">Всего: {totalItems}</p>
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-initial">
            <div className="w-full min-w-0 sm:w-64">
              <DocumentsFlowTextFilter
                id="tour-incoming-filter-name"
                aria-label="Поиск по названию"
                placeholder="Название"
                value={nameDraft}
                onChange={setNameDraft}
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
              onPress={advancedCount > 0 ? handleResetAdvanced : handleRefresh}
            >
              <ArrowRotateRight className="size-4" />
            </ButtonIcon>
            {detailPanelToggle}
          </div>
        </div>

        {filtersOpen || advancedCount > 0 ? (
          <div className="flex shrink-0 flex-col gap-3">
            {filtersOpen ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Автор</Label>
                  <DocumentsFlowTextFilter
                    aria-label="Поиск по автору"
                    placeholder="Автор (ФИО)"
                    value={creatorDraft}
                    onChange={setCreatorDraft}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Дата от</Label>
                  <DocumentsFlowDateFilter
                    aria-label="Дата создания с"
                    value={createdFrom}
                    onChange={handleCreatedFromChange}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Дата до</Label>
                  <DocumentsFlowDateFilter
                    aria-label="Дата создания по"
                    value={createdTo}
                    onChange={handleCreatedToChange}
                  />
                </div>
              </div>
            ) : null}

            {advancedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {filterChips.map((chip) => (
                  <Chip
                    key={chip.key}
                    className="max-w-full pe-1"
                    color="accent"
                    size="sm"
                    variant="soft"
                  >
                    <Chip.Label className="truncate">{chip.label}</Chip.Label>
                    <ButtonIcon
                      label={`Убрать фильтр: ${chip.label}`}
                      className="text-inherit max-h-4 max-w-4 min-h-4 min-w-4 shrink-0 hover:bg-transparent"
                      size="sm"
                      variant="ghost"
                      onPress={() => clearAdvancedField(chip.key)}
                    >
                      <Xmark className="size-3" />
                    </ButtonIcon>
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          id="tour-incoming-table"
          aria-busy={loading}
          className={cn(
            'w-full min-w-0 transition-opacity duration-150 ease-out lg:min-h-0 lg:flex-1 lg:overflow-y-auto',
            loading && items.length > 0 && 'opacity-60',
          )}
        >
          {loading && items.length === 0 ? (
            <TableSkeleton rows={itemsPerPage} columns={columns.length} />
          ) : null}

          {error ? <p className="text-danger text-sm">{error}</p> : null}

          {!loading && items.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <File className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>Входящих документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Опубликованные документы, где вы указаны получателем, появятся в этом списке.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {items.length > 0 ? (
            <DocumentsFlowDocumentsGrid
              ariaLabel="Входящие документы"
              columns={columns}
              data={items}
              disabledKeys={disabledKeys}
              getRowId={(row) => row.recipientId}
              selectedRowKeys={selectedRowKeys}
              onRowSelect={handleRowSelect}
            />
          ) : null}
        </div>

        {items.length > 0 ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>
    </div>
  );
}
