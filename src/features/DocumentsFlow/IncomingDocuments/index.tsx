'use client';

import { File } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setIncomingFilters, setIncomingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchIncomingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px]' },
  { id: 'name', name: 'Название', className: 'min-w-[160px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[120px]' },
  { id: 'status', name: 'Статус', className: 'min-w-[120px]' },
  { id: 'organization', name: 'Организация', className: 'min-w-[140px]' },
  { id: 'createdAt', name: 'Создан', className: 'min-w-[120px]' },
] as const;

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU');
}

export default function IncomingDocuments() {
  const router = useRouter();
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
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Входящие документы</h1>

      <Widget className="flex flex-col gap-4 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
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

        {loading ? (
          <div className="flex min-h-48 items-center justify-center">
            <Spinner size="lg" color="accent" />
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
          <>
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Входящие документы" className="min-w-[720px]">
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
                      const doc = row.document;
                      const docId = doc?.id;
                      return (
                        <Table.Row
                          key={row.recipientId}
                          id={String(row.recipientId)}
                          className={docId ? 'cursor-pointer' : ''}
                          onAction={
                            docId ? () => router.push(`/document-in/${docId}`) : undefined
                          }
                        >
                          <Table.Cell>{doc?.id ?? '—'}</Table.Cell>
                          <Table.Cell>{doc?.name ?? '—'}</Table.Cell>
                          <Table.Cell>{doc?.documentType?.name ?? '—'}</Table.Cell>
                          <Table.Cell>{row.recipientStatusLabel ?? '—'}</Table.Cell>
                          <Table.Cell>
                            {doc?.organization?.path ?? doc?.organization?.name ?? '—'}
                          </Table.Cell>
                          <Table.Cell>{formatDate(doc?.createdAt)}</Table.Cell>
                        </Table.Row>
                      );
                    }}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </>
        ) : null}
      </Widget>
    </div>
  );
}
