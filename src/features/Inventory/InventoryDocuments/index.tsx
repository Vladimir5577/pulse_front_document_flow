'use client';

import { FileText, FunnelXmark, Paperclip, Plus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Chip,
  Dropdown,
  Input,
  Label,
  ListBox,
  SearchField,
  Select,
  Spinner,
  TextField,
} from '@heroui/react';
import { DataGrid, EmptyState, Widget, type DataGridColumn } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { DEFAULT_PAGE } from '@/config';
import { inventoryDocumentNumberLabel } from '@/features/Inventory/inventoryApi';
import { formatDateHumanized } from '@/lib/utils';
import {
  selectInventoryDocuments,
  setInventoryDocumentsQuery,
} from '@/redux/inventory/inventoryDocumentsSlice';
import { fetchInventoryDocuments } from '@/redux/inventory/inventoryDocumentsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryDocument,
  InventoryDocumentFilters,
} from '@/types/features/inventory';

import {
  CREATABLE_DOCUMENT_TYPES,
  DOCUMENT_STATUS_CHOICES,
  DOCUMENT_STATUS_CHIP_COLORS,
  DOCUMENT_TYPE_LABELS,
  type CreatableDocumentType,
} from './constants';
import { InventoryDocumentCreateSheet } from './InventoryDocumentCreateSheet';
import { InventoryDocumentDetailSheet } from './InventoryDocumentDetailSheet';

const SEARCH_DEBOUNCE_MS = 400;

const GRID_COLUMNS: DataGridColumn<InventoryDocument>[] = [
  {
    id: 'number',
    header: 'Номер',
    isRowHeader: true,
    minWidth: 130,
    cell: (row) => (
      <span className="text-sm font-medium">{inventoryDocumentNumberLabel(row.number)}</span>
    ),
  },
  {
    id: 'type',
    header: 'Тип',
    minWidth: 140,
    cell: (row) => <span className="text-sm">{row.type.label}</span>,
  },
  {
    id: 'docDate',
    header: 'Дата',
    align: 'center',
    minWidth: 110,
    cellClassName: 'whitespace-nowrap',
    cell: (row) => (
      <span className="text-muted text-sm">{formatDateHumanized(row.doc_date)}</span>
    ),
  },
  {
    id: 'status',
    header: 'Статус',
    minWidth: 120,
    cell: (row) => (
      <Chip color={DOCUMENT_STATUS_CHIP_COLORS[row.status.value]} size="sm" variant="soft">
        {row.status.label}
      </Chip>
    ),
  },
  {
    id: 'counterparty',
    header: 'Контрагент / основание',
    minWidth: 180,
    cell: (row) => (
      <span className="text-muted text-sm">
        {row.supplier_name ?? row.basis_type?.name ?? '—'}
      </span>
    ),
  },
  {
    id: 'author',
    header: 'Автор',
    minWidth: 150,
    cell: (row) => (
      <span className="text-muted text-sm">{row.created_by?.fullName ?? '—'}</span>
    ),
  },
  {
    id: 'linesCount',
    header: 'Строк',
    align: 'center',
    minWidth: 70,
    cell: (row) => <span className="text-muted text-sm tabular-nums">{row.lines_count}</span>,
  },
  {
    id: 'files',
    header: '',
    align: 'center',
    minWidth: 50,
    cell: (row) =>
      row.files_count > 0 ? (
        <span className="text-muted inline-flex items-center gap-1 text-xs" title="Есть сканы">
          <Paperclip className="size-4" />
          {row.files_count}
        </span>
      ) : null,
  },
];

export default function InventoryDocuments() {
  const dispatch = useAppDispatch();
  const { items, pagination, filters, page, loading } = useAppSelector(selectInventoryDocuments);

  const [searchDraft, setSearchDraft] = useState(filters.search);
  const [createType, setCreateType] = useState<CreatableDocumentType | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchInventoryDocuments());
  }, [dispatch]);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === filters.search) {
        return;
      }
      const nextFilters = { search: searchDraft };
      dispatch(setInventoryDocumentsQuery({ filters: nextFilters, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryDocuments({ filters: nextFilters, page: DEFAULT_PAGE }));
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  const applyFilters = useCallback(
    (nextFilters: Partial<InventoryDocumentFilters>) => {
      dispatch(setInventoryDocumentsQuery({ filters: nextFilters, page: DEFAULT_PAGE }));
      void dispatch(fetchInventoryDocuments({ filters: nextFilters, page: DEFAULT_PAGE }));
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryDocumentsQuery({ page: nextPage }));
      void dispatch(fetchInventoryDocuments({ page: nextPage }));
    },
    [dispatch],
  );

  const handleResetFilters = useCallback(() => {
    setSearchDraft('');
    applyFilters({ type: '', status: '', dateFrom: '', dateTo: '', search: '' });
  }, [applyFilters]);

  const openDetail = useCallback((id: number) => {
    setDetailId(id);
    setIsDetailOpen(true);
  }, []);

  const handleCreated = useCallback(
    (documentId: number) => {
      void dispatch(fetchInventoryDocuments());
      openDetail(documentId);
    },
    [dispatch, openDetail],
  );

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasFilters =
    filters.search.trim() !== '' ||
    filters.type !== '' ||
    filters.status !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '';

  const renderGridBody = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <FileText className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'Ничего не найдено' : 'Документов пока нет'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Попробуйте изменить запрос или сбросить фильтры.'
                : 'Создайте первый документ: приход по УПД, перемещение, расход или списание.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <DataGrid
        aria-label="Реестр документов инвентаризации"
        className="w-full min-w-0"
        columns={GRID_COLUMNS}
        contentClassName="w-full min-w-0"
        data={items}
        getRowId={(row) => row.id}
        scrollContainerClassName="w-full min-w-0"
        selectionBehavior="replace"
        selectionMode="single"
        onRowAction={(key) => {
          const id = Number(key);
          if (Number.isFinite(id)) {
            openDetail(id);
          }
        }}
        onSelectionChange={(keys) => {
          if (keys === 'all') return;
          const key = [...keys][0];
          if (key != null) {
            const id = Number(key);
            if (Number.isFinite(id)) {
              openDetail(id);
            }
          }
        }}
      />
    );
  };

  return (
    <div className="p-2 md:p-6">
      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-col gap-4 py-3">
          <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <SearchField
              aria-label="Поиск по документам"
              variant="primary"
              className="w-full lg:max-w-md"
              value={searchDraft}
              onChange={setSearchDraft}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input
                  className="w-full"
                  placeholder="Поиск по номеру, поставщику, основанию…"
                />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            <Dropdown>
              <Button variant="primary" size="sm" className="shrink-0">
                <Plus className="size-4" />
                Создать
              </Button>
              <Dropdown.Popover className="min-w-[220px]">
                <Dropdown.Menu aria-label="Тип создаваемого документа">
                  {CREATABLE_DOCUMENT_TYPES.map((type) => (
                    <Dropdown.Item
                      key={type}
                      id={type}
                      textValue={DOCUMENT_TYPE_LABELS[type]}
                      onPress={() => {
                        setCreateType(type);
                        setIsCreateOpen(true);
                      }}
                    >
                      <Label>{DOCUMENT_TYPE_LABELS[type]}</Label>
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
            <Select
              aria-label="Тип документа"
              className="w-full"
              placeholder="Все типы"
              value={filters.type || null}
              onChange={(key: Key | null) =>
                applyFilters({ type: (key ? String(key) : '') as InventoryDocumentFilters['type'] })
              }
            >
              <Label>Тип</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item id="" textValue="— Все —">
                    — Все —
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {(
                    Object.keys(DOCUMENT_TYPE_LABELS) as (keyof typeof DOCUMENT_TYPE_LABELS)[]
                  ).map((type) => (
                    <ListBox.Item key={type} id={type} textValue={DOCUMENT_TYPE_LABELS[type]}>
                      {DOCUMENT_TYPE_LABELS[type]}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <Select
              aria-label="Статус документа"
              className="w-full"
              placeholder="Все статусы"
              value={filters.status || null}
              onChange={(key: Key | null) =>
                applyFilters({
                  status: (key ? String(key) : '') as InventoryDocumentFilters['status'],
                })
              }
            >
              <Label>Статус</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  <ListBox.Item id="" textValue="— Все —">
                    — Все —
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                  {DOCUMENT_STATUS_CHOICES.map((status) => (
                    <ListBox.Item
                      key={status.value}
                      id={status.value}
                      textValue={status.label}
                    >
                      {status.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>

            <TextField className="w-full" name="filter-date-from">
              <Label>Период: с</Label>
              <Input
                aria-label="Дата с"
                type="date"
                value={filters.dateFrom}
                variant="secondary"
                onChange={(event) => applyFilters({ dateFrom: event.target.value })}
              />
            </TextField>

            <TextField className="w-full" name="filter-date-to">
              <Label>Период: по</Label>
              <Input
                aria-label="Дата по"
                type="date"
                value={filters.dateTo}
                variant="secondary"
                onChange={(event) => applyFilters({ dateTo: event.target.value })}
              />
            </TextField>

            <Button
              aria-label="Сбросить фильтры"
              isDisabled={!hasFilters}
              size="sm"
              variant="ghost"
              onPress={handleResetFilters}
            >
              <FunnelXmark className="size-4" />
              Сбросить
            </Button>
          </div>
        </Widget.Header>

        <Widget.Content className="bg-transparent p-0 shadow-none [box-shadow:none]">
          {renderGridBody()}
        </Widget.Content>

        {totalPages > 1 ? (
          <Widget.Footer>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          </Widget.Footer>
        ) : null}
      </Widget>

      <InventoryDocumentCreateSheet
        documentType={createType}
        isOpen={isCreateOpen}
        onCreated={handleCreated}
        onOpenChange={setIsCreateOpen}
      />

      <InventoryDocumentDetailSheet
        documentId={detailId}
        isOpen={isDetailOpen}
        onOpenChange={setIsDetailOpen}
      />
    </div>
  );
}
