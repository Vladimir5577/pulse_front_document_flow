'use client';

import { ArrowRotateRight, File } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useMemo } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchOutgoingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

import { DocumentsFlowDocumentsGrid } from '../DocumentsFlowDataGrid/DocumentsFlowDocumentsGrid';
import { OUTGOING_DOCUMENTS_GRID_COLUMNS } from '../DocumentsFlowDataGrid/outgoingDocumentsGridColumns';
import { useDocumentsFlowBreakpoints } from '../DocumentsFlowDataGrid/useDocumentsFlowBreakpoints';
import { useVisibleDocumentsFlowColumns } from '../DocumentsFlowDataGrid/useVisibleDocumentsFlowColumns';
import { DocumentsFlowTextFilter } from '../DocumentsFlowTextFilter';
import { useOutgoingDocumentsAutoFilter } from './useOutgoingDocumentsAutoFilter';

type OutgoingDocumentsListProps = {
  detailPanelToggle?: ReactNode;
  selectedDocumentId: number | null;
  onSelectDocument: (documentId: number) => void;
};

export function OutgoingDocumentsList({
  detailPanelToggle,
  selectedDocumentId,
  onSelectDocument,
}: OutgoingDocumentsListProps) {
  const dispatch = useAppDispatch();
  const { items, pagination, loading, error, page } = useAppSelector(
    (state) => state.documentsFlow.outDocuments,
  );

  const { nameDraft, setNameDraft, handleRefresh } = useOutgoingDocumentsAutoFilter();

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setOutgoingPage(nextPage));
      void dispatch(fetchOutgoingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const selectedRowKeys = useMemo(() => {
    if (selectedDocumentId == null) return new Set<string | number>();
    return new Set([selectedDocumentId]);
  }, [selectedDocumentId]);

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
    <div className="flex w-full min-w-0 flex-col p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:pe-0">
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:min-h-0 lg:flex-1 lg:overflow-hidden">
        <div className="flex shrink-0 items-center gap-2">
          <div id="tour-outgoing-filters" className="min-w-0 flex-1">
            <DocumentsFlowTextFilter
              id="tour-outgoing-filter-name"
              aria-label="Поиск по названию"
              placeholder="Название"
              value={nameDraft}
              onChange={setNameDraft}
            />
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
          {detailPanelToggle}
        </div>

        <div
          id="tour-outgoing-table"
          className="w-full min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto"
        >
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
