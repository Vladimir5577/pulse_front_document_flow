'use client';

import { File } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingFilters, setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';
import { DEFAULT_INCOMING_FILTERS } from '@/types/features/documentsFlow';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { INCOMING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/incomingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowDateFilter } from '../DocumentsFlowDateFilter';
import { DocumentsFlowFilterField } from '../DocumentsFlowFilterField';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import { DocumentsFlowTypeFilter } from '../DocumentsFlowTypeFilter';
import { useIncomingDocumentsAutoFilter } from './useIncomingDocumentsAutoFilter';

const ALL_STATUSES_KEY = 'all';

type IncomingDocumentsListProps = {
  onSelectDocument: (documentId: number) => void;
};

export function IncomingDocumentsList({ onSelectDocument }: IncomingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const { items, pagination, loading, error, page, filters, statusChoices, typeChoices } =
    useAppSelector((state) => state.documentsFlow.inDocuments);

  const {
    nameDraft,
    setNameDraft,
    creatorDraft,
    setCreatorDraft,
    createdFrom,
    createdTo,
    handleCreatedFromChange,
    handleCreatedToChange,
  } = useIncomingDocumentsAutoFilter();

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setIncomingPage(nextPage));
      void dispatch(fetchIncomingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const handleStatusChange = useCallback(
    (key: Key) => {
      const nextStatus = key === ALL_STATUSES_KEY ? '' : String(key);
      if (nextStatus === filters.status) return;
      dispatch(setIncomingFilters({ status: nextStatus }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    },
    [dispatch, filters.status],
  );

  const handleTypeChange = useCallback(
    (typeId: string) => {
      if (typeId === filters.typeId) return;
      dispatch(setIncomingFilters({ typeId }));
      dispatch(setIncomingPage(1));
      void dispatch(fetchIncomingDocuments({ page: 1 }));
    },
    [dispatch, filters.typeId],
  );

  const handleResetFilters = useCallback(() => {
    dispatch(setIncomingFilters({ ...DEFAULT_INCOMING_FILTERS }));
    dispatch(setIncomingPage(1));
    void dispatch(fetchIncomingDocuments({ page: 1 }));
  }, [dispatch]);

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

  const statusEntries = useMemo(
    () => Object.entries(statusChoices ?? {}),
    [statusChoices],
  );

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-4">
      <Widget className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        {statusEntries.length > 0 ? (
          <div
            aria-label="Фильтр по вашему статусу"
            className="flex shrink-0 flex-wrap gap-1.5"
            id="tour-incoming-status-filter"
            role="group"
          >
            {[[ALL_STATUSES_KEY, 'Все'] as const, ...statusEntries].map(([value, label]) => {
              const isActive = (filters.status || ALL_STATUSES_KEY) === value;
              return (
                <Button
                  key={value}
                  aria-pressed={isActive}
                  className="h-7 rounded-full px-3 text-xs"
                  size="sm"
                  variant={isActive ? 'primary' : 'outline'}
                  onPress={() => handleStatusChange(value)}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        ) : null}

        <div
          id="tour-incoming-filters"
          className="grid shrink-0 grid-cols-1 items-end gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
        >
          <DocumentsFlowFilterField label="Название">
            <DocumentsFlowTextFilter
              id="tour-incoming-filter-name"
              aria-label="Поиск по названию"
              placeholder="Название"
              value={nameDraft}
              onChange={setNameDraft}
            />
          </DocumentsFlowFilterField>
          <DocumentsFlowFilterField label="Создатель (ФИО)">
            <DocumentsFlowTextFilter
              aria-label="Поиск по создателю"
              placeholder="Иванов Иван"
              value={creatorDraft}
              onChange={setCreatorDraft}
            />
          </DocumentsFlowFilterField>
          <DocumentsFlowFilterField label="Тип документа">
            <DocumentsFlowTypeFilter
              aria-label="Фильтр по типу документа"
              types={typeChoices ?? []}
              value={filters.typeId}
              onChange={handleTypeChange}
            />
          </DocumentsFlowFilterField>
          <DocumentsFlowFilterField label="Создан с" htmlFor="incoming-created-from">
            <DocumentsFlowDateFilter
              id="incoming-created-from"
              aria-label="Дата создания с"
              value={createdFrom}
              onChange={handleCreatedFromChange}
            />
          </DocumentsFlowFilterField>
          <DocumentsFlowFilterField label="Создан по" htmlFor="incoming-created-to">
            <DocumentsFlowDateFilter
              id="incoming-created-to"
              aria-label="Дата создания по"
              value={createdTo}
              onChange={handleCreatedToChange}
            />
          </DocumentsFlowFilterField>
          <Button
            className="w-full md:w-auto md:justify-self-start"
            size="sm"
            variant="outline"
            onPress={handleResetFilters}
          >
            Сбросить
          </Button>
        </div>

        <div id="tour-incoming-table" className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex h-full min-h-48 items-center justify-center">
              <Spinner color="accent" size="lg" />
            </div>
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

          {!loading && items.length > 0 ? (
            <DocumentsFlowDocumentsGrid
              ariaLabel="Входящие документы"
              columns={columns}
              data={items}
              disabledKeys={disabledKeys}
              getRowId={(row) => row.recipientId}
              onRowSelect={handleRowSelect}
            />
          ) : null}
        </div>

        {!loading && items.length > 0 ? (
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
