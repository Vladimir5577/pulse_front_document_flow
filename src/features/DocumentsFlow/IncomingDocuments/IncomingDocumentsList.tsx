'use client';

import { File } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingFilters, setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px] hidden md:table-cell' },
  { id: 'name', name: 'Название', className: 'min-w-[160px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[120px] hidden lg:table-cell' },
  { id: 'status', name: 'Статус', className: 'min-w-[120px]' },
  { id: 'organization', name: 'Организация', className: 'min-w-[140px] hidden xl:table-cell' },
  { id: 'createdAt', name: 'Создан', className: 'min-w-[120px] hidden sm:table-cell' },
] as const;

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU');
}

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
  const { items, pagination, loading, error, page, filters } = useAppSelector(
    (state) => state.documentsFlow.inDocuments,
  );

  useEffect(() => {
    void dispatch(fetchIncomingDocuments());
  }, [dispatch]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setIncomingPage(nextPage));
      void dispatch(fetchIncomingDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
      {detailPanelToggle ? (
        <div className="mb-2 flex shrink-0 justify-end">{detailPanelToggle}</div>
      ) : null}
      <Widget className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4">
        <div className="grid shrink-0 grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <input
            className="border-border rounded-lg border px-3 py-2 text-sm"
            placeholder="Название"
            value={filters.name}
            onChange={(e) => dispatch(setIncomingFilters({ name: e.target.value }))}
          />
          <input
            className="border-border rounded-lg border px-3 py-2 text-sm"
            placeholder="Создатель (ФИО)"
            value={filters.creator}
            onChange={(e) => dispatch(setIncomingFilters({ creator: e.target.value }))}
          />
          <input
            className="border-border rounded-lg border px-3 py-2 text-sm"
            type="date"
            value={filters.createdFrom}
            onChange={(e) => dispatch(setIncomingFilters({ createdFrom: e.target.value }))}
          />
          <input
            className="border-border rounded-lg border px-3 py-2 text-sm"
            type="date"
            value={filters.createdTo}
            onChange={(e) => dispatch(setIncomingFilters({ createdTo: e.target.value }))}
          />
          <button
            className="bg-accent text-accent-foreground rounded-lg px-4 py-2 text-sm"
            type="button"
            onClick={() => {
              dispatch(setIncomingPage(1));
              void dispatch(fetchIncomingDocuments({ page: 1 }));
            }}
          >
            Применить
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex min-h-48 items-center justify-center">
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
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Входящие документы" className="min-w-[480px]">
                  <Table.Header columns={[...TABLE_COLUMNS]}>
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'name'} className={column.className}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body items={items}>
                    {(row) => {
                      const doc = row.document;
                      const docId = doc?.id;
                      const isSelected = docId != null && docId === selectedDocumentId;

                      return (
                        <Table.Row
                          key={row.recipientId}
                          id={String(row.recipientId)}
                          className={
                            docId
                              ? `cursor-pointer ${isSelected ? 'bg-default/50' : 'hover:bg-default/30'}`
                              : ''
                          }
                          onAction={docId ? () => onSelectDocument(docId) : undefined}
                        >
                          <Table.Cell className="hidden md:table-cell">{doc?.id ?? '—'}</Table.Cell>
                          <Table.Cell>{doc?.name ?? '—'}</Table.Cell>
                          <Table.Cell className="hidden lg:table-cell">
                            {doc?.documentType?.name ?? '—'}
                          </Table.Cell>
                          <Table.Cell>{row.recipientStatusLabel ?? '—'}</Table.Cell>
                          <Table.Cell className="hidden xl:table-cell">
                            {doc?.organization?.path ?? doc?.organization?.name ?? '—'}
                          </Table.Cell>
                          <Table.Cell className="hidden sm:table-cell">
                            {formatDate(doc?.createdAt)}
                          </Table.Cell>
                        </Table.Row>
                      );
                    }}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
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
