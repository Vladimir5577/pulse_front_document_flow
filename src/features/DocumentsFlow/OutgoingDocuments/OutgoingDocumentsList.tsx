'use client';

import { File } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingFilters, setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { DEFAULT_OUTGOING_FILTERS } from '@/types/features/documentsFlow';
import { fetchOutgoingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { OUTGOING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/outgoingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowFilterField } from '../DocumentsFlowFilterField';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import { DocumentsFlowTypeFilter } from '../DocumentsFlowTypeFilter';
import { useOutgoingDocumentsAutoFilter } from './useOutgoingDocumentsAutoFilter';

type OutgoingDocumentsListProps = {
  onSelectDocument: (documentId: number) => void;
};

export function OutgoingDocumentsList({ onSelectDocument }: OutgoingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const { items, pagination, loading, error, page, filters, typeChoices } = useAppSelector(
    (state) => state.documentsFlow.outDocuments,
  );

  const { nameDraft, setNameDraft } = useOutgoingDocumentsAutoFilter();

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setOutgoingPage(nextPage));
      void dispatch(fetchOutgoingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const handleTypeChange = useCallback(
    (typeId: string) => {
      if (typeId === filters.typeId) return;
      dispatch(setOutgoingFilters({ typeId }));
      dispatch(setOutgoingPage(1));
      void dispatch(fetchOutgoingDocuments({ page: 1 }));
    },
    [dispatch, filters.typeId],
  );

  const handleResetFilters = useCallback(() => {
    dispatch(setOutgoingFilters({ ...DEFAULT_OUTGOING_FILTERS }));
    dispatch(setOutgoingPage(1));
    void dispatch(fetchOutgoingDocuments({ page: 1 }));
  }, [dispatch]);

  const handleRowSelect = useCallback(
    (key: string | number) => {
      const docId = Number(key);
      if (Number.isFinite(docId)) onSelectDocument(docId);
    },
    [onSelectDocument],
  );

  const breakpoints = useDocumentsFlowBreakpoints();
  const columns = useVisibleDocumentsFlowColumns(OUTGOING_DOCUMENTS_GRID_COLUMNS, breakpoints);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-4">
      <Widget className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <div
          id="tour-outgoing-filters"
          className="grid shrink-0 grid-cols-1 items-end gap-3 md:grid-cols-3"
        >
          <DocumentsFlowFilterField label="Название">
            <DocumentsFlowTextFilter
              id="tour-outgoing-filter-name"
              aria-label="Поиск по названию"
              placeholder="Название"
              value={nameDraft}
              onChange={setNameDraft}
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
          <Button
            className="w-full md:w-auto md:justify-self-start"
            size="sm"
            variant="outline"
            onPress={handleResetFilters}
          >
            Сбросить
          </Button>
        </div>

        <div id="tour-outgoing-table" className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto">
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
                <EmptyState.Title>Исходящих документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Документы, которые вы создали, появятся в этом списке.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {!loading && items.length > 0 ? (
            <DocumentsFlowDocumentsGrid
              ariaLabel="Исходящие документы"
              columns={columns}
              data={items}
              getRowId={(row) => row.id}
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
