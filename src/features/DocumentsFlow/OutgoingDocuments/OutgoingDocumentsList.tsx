'use client';

import { File } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import type { ReactNode } from 'react';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingFilters, setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchOutgoingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px] hidden md:table-cell' },
  { id: 'name', name: 'Название', className: 'min-w-[160px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[120px] hidden lg:table-cell' },
  { id: 'status', name: 'Статус', className: 'min-w-[120px]' },
  { id: 'published', name: 'Опубликован', className: 'min-w-[100px] hidden sm:table-cell' },
  { id: 'createdAt', name: 'Создан', className: 'min-w-[120px] hidden sm:table-cell' },
] as const;

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU');
}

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
  const { items, pagination, loading, error, page, filters } = useAppSelector(
    (state) => state.documentsFlow.outDocuments,
  );

  useEffect(() => {
    void dispatch(fetchOutgoingDocuments());
  }, [dispatch]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setOutgoingPage(nextPage));
      void dispatch(fetchOutgoingDocuments({ page: nextPage }));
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
        <div className="flex shrink-0 flex-wrap gap-3">
          <input
            className="border-border min-w-[200px] flex-1 rounded-lg border px-3 py-2 text-sm"
            placeholder="Название"
            value={filters.name}
            onChange={(e) => dispatch(setOutgoingFilters({ name: e.target.value }))}
          />
          <button
            className="bg-accent text-accent-foreground rounded-lg px-4 py-2 text-sm"
            type="button"
            onClick={() => {
              dispatch(setOutgoingPage(1));
              void dispatch(fetchOutgoingDocuments({ page: 1 }));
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
                <EmptyState.Title>Исходящих документов нет</EmptyState.Title>
                <EmptyState.Description>
                  Документы, которые вы создали, появятся в этом списке.
                </EmptyState.Description>
              </EmptyState.Header>
            </EmptyState>
          ) : null}

          {!loading && items.length > 0 ? (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Исходящие документы" className="min-w-[480px]">
                  <Table.Header columns={[...TABLE_COLUMNS]}>
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === 'name'}
                        className={column.className}
                      >
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body items={items}>
                    {(row) => {
                      const isSelected = row.id === selectedDocumentId;

                      return (
                        <Table.Row
                          key={row.id}
                          id={String(row.id)}
                          className={`cursor-pointer ${isSelected ? 'bg-default/50' : 'hover:bg-default/30'}`}
                          onAction={() => onSelectDocument(row.id)}
                        >
                          <Table.Cell className="hidden md:table-cell">
                            <span className="text-muted text-sm">{row.id}</span>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="text-foreground text-sm font-medium">{row.name}</span>
                          </Table.Cell>
                          <Table.Cell className="hidden lg:table-cell">
                            <span className="text-foreground text-sm">
                              {row.documentType?.name ?? '—'}
                            </span>
                          </Table.Cell>
                          <Table.Cell>
                            <span className="text-foreground text-sm">{row.statusLabel ?? '—'}</span>
                          </Table.Cell>
                          <Table.Cell className="hidden sm:table-cell">
                            <span className="text-foreground text-sm">
                              {row.isPublished ? 'Да' : 'Нет'}
                            </span>
                          </Table.Cell>
                          <Table.Cell className="hidden sm:table-cell">
                            <span className="text-muted text-sm">{formatDate(row.createdAt)}</span>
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
