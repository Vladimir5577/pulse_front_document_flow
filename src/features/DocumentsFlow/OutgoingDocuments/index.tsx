'use client';

import { File } from '@gravity-ui/icons';
import { Spinner, Table } from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setOutgoingFilters, setOutgoingPage } from '@/redux/documentsFlow/documentsFlowSlice';
import { fetchOutgoingDocuments } from '@/redux/documentsFlow/documentsFlowThunk';

const TABLE_COLUMNS = [
  { id: 'id', name: 'ID', className: 'w-[72px]' },
  { id: 'name', name: 'Название', className: 'min-w-[160px]' },
  { id: 'type', name: 'Тип', className: 'min-w-[120px]' },
  { id: 'status', name: 'Статус', className: 'min-w-[120px]' },
  { id: 'published', name: 'Опубликован', className: 'min-w-[100px]' },
  { id: 'createdAt', name: 'Создан', className: 'min-w-[120px]' },
] as const;

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('ru-RU');
}

export default function OutgoingDocuments() {
  const router = useRouter();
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
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Исходящие документы</h1>

      <Widget className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap gap-3">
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
              <EmptyState.Title>Исходящих документов нет</EmptyState.Title>
              <EmptyState.Description>
                Документы, которые вы создали, появятся в этом списке.
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : null}

        {!loading && items.length > 0 ? (
          <>
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Исходящие документы" className="min-w-[720px]">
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
                  <Table.Body>
                    {items.map((row, index) => (
                      <Table.Row
                        key={row.id}
                        id={String(row.id)}
                        className={`cursor-pointer ${index === items.length - 1 ? '[&_td]:border-b-0' : ''}`}
                        onAction={() => router.push(`/document-out/${row.id}`)}
                      >
                        <Table.Cell>
                          <span className="text-muted text-sm">{row.id}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm font-medium">{row.name}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm">
                            {row.documentType?.name ?? '—'}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm">{row.statusLabel ?? '—'}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-foreground text-sm">
                            {row.isPublished ? 'Да' : 'Нет'}
                          </span>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-muted text-sm">{formatDate(row.createdAt)}</span>
                        </Table.Cell>
                      </Table.Row>
                    ))}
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
