'use client';

import { File } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useMemo } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { INCOMING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/incomingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowDateFilter } from '../DocumentsFlowDateFilter';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import { useIncomingDocumentsAutoFilter } from './useIncomingDocumentsAutoFilter';

type IncomingDocumentsListProps = {
  detailPanelToggle?: ReactNode;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
};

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
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden p-4 lg:pe-0">
      <Widget className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <div className="flex shrink-0 items-start gap-2">
          <div
            id="tour-incoming-filters"
            className="grid min-w-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4"
          >
            <DocumentsFlowTextFilter
              id="tour-incoming-filter-name"
              aria-label="Поиск по названию"
              placeholder="Название"
              value={nameDraft}
              onChange={setNameDraft}
            />
            <DocumentsFlowTextFilter
              aria-label="Поиск по автору"
              placeholder="Автор (ФИО)"
              value={creatorDraft}
              onChange={setCreatorDraft}
            />
            <DocumentsFlowDateFilter
              aria-label="Дата создания с"
              value={createdFrom}
              onChange={handleCreatedFromChange}
            />
            <DocumentsFlowDateFilter
              aria-label="Дата создания по"
              value={createdTo}
              onChange={handleCreatedToChange}
            />
          </div>
          {detailPanelToggle}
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
              selectedRowKeys={selectedRowKeys}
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
