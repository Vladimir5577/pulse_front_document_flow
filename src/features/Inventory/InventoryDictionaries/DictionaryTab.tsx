'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Modal, SearchField, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { DEFAULT_PAGE } from '@/config';
import { setInventoryDictionaryQuery } from '@/redux/inventory/inventoryDictionariesSlice';
import {
  createInventoryDictionaryItem,
  deleteInventoryDictionaryItem,
  fetchInventoryDictionary,
  updateInventoryDictionaryItem,
} from '@/redux/inventory/inventoryDictionariesThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type {
  InventoryDictionaryKey,
  InventoryDictionaryState,
} from '@/types/features/inventory';

const SEARCH_DEBOUNCE_MS = 400;

export interface DictionaryTabConfig<T extends { id: number }, Draft> {
  dictionary: InventoryDictionaryKey;
  /** Название справочника (aria, заголовки диалогов). */
  title: string;
  addLabel: string;
  searchPlaceholder: string;
  emptyTitle: string;
  columns: readonly { id: string; name: string; className?: string }[];
  createDraft: () => Draft;
  draftFromItem: (item: T) => Draft;
  toPayload: (draft: Draft) => Record<string, unknown>;
  isDraftValid: (draft: Draft) => boolean;
  renderCells: (item: T) => ReactNode;
  renderForm: (draft: Draft, setDraft: (draft: Draft) => void) => ReactNode;
  getItemName: (item: T) => string;
}

type DictionaryTabProps<T extends { id: number }, Draft> = {
  config: DictionaryTabConfig<T, Draft>;
};

export function DictionaryTab<T extends { id: number }, Draft>({
  config,
}: DictionaryTabProps<T, Draft>) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const dictionaryState = useAppSelector(
    (state) => state.inventoryDictionaries[config.dictionary],
  ) as unknown as InventoryDictionaryState<T>;
  const { items, pagination, search, page, loading } = dictionaryState;

  const [searchDraft, setSearchDraft] = useState(search);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<T | null>(null);
  const [draft, setDraft] = useState<Draft>(() => config.createDraft());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void dispatch(fetchInventoryDictionary(config.dictionary));
  }, [dispatch, config.dictionary]);

  useEffect(() => {
    setSearchDraft(search);
  }, [search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === search) {
        return;
      }

      dispatch(
        setInventoryDictionaryQuery({
          dictionary: config.dictionary,
          search: searchDraft,
          page: DEFAULT_PAGE,
        }),
      );
      void dispatch(
        fetchInventoryDictionary(config.dictionary, {
          search: searchDraft,
          page: DEFAULT_PAGE,
        }),
      );
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, config.dictionary, search, searchDraft]);

  const totalPages = pagination?.total_pages ?? 1;
  const currentPage = pagination?.current_page ?? page;
  const totalItems = pagination?.total_items ?? 0;
  const itemsPerPage = pagination?.items_per_page ?? 10;
  const hasSearch = search.trim().length > 0;

  const handlePageChange = useCallback(
    (nextPage: number) => {
      dispatch(setInventoryDictionaryQuery({ dictionary: config.dictionary, page: nextPage }));
      void dispatch(fetchInventoryDictionary(config.dictionary, { page: nextPage }));
    },
    [dispatch, config.dictionary],
  );

  const openCreateModal = useCallback(() => {
    setEditingItem(null);
    setDraft(config.createDraft());
    setModalOpen(true);
  }, [config]);

  const openEditModal = useCallback(
    (item: T) => {
      setEditingItem(item);
      setDraft(config.draftFromItem(item));
      setModalOpen(true);
    },
    [config],
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const payload = config.toPayload(draft);
      if (editingItem) {
        await dispatch(updateInventoryDictionaryItem(config.dictionary, editingItem.id, payload));
      } else {
        await dispatch(createInventoryDictionaryItem(config.dictionary, payload));
      }
      setModalOpen(false);
    } catch {
      // Ошибка уже показана toast-ом в apiFetch — форму оставляем открытой.
    } finally {
      setSaving(false);
    }
  }, [config, dispatch, draft, editingItem]);

  const handleDelete = useCallback(
    async (item: T) => {
      const approved = await confirm({
        title: `Удалить «${config.getItemName(item)}»?`,
        message: `Запись справочника «${config.title}» будет удалена. Действие нельзя отменить.`,
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!approved) {
        return;
      }

      try {
        await dispatch(deleteInventoryDictionaryItem(config.dictionary, item.id));
      } catch {
        // Ошибка уже показана toast-ом в apiFetch.
      }
    },
    [confirm, config, dispatch],
  );

  const renderTableBody = () => {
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
              <Plus className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasSearch ? 'Ничего не найдено' : config.emptyTitle}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasSearch
                ? 'Попробуйте изменить запрос или сбросить фильтр.'
                : `Нажмите «${config.addLabel}», чтобы создать первую запись.`}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel={config.title} contentClassName="min-w-[720px]">
        <Table.Header columns={[...config.columns, { id: 'actions', name: '', className: 'w-[1%]' }]}>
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
          {items.map((item, index) => (
            <Table.Row
              key={item.id}
              id={String(item.id)}
              className={index === items.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              {config.renderCells(item)}
              <Table.Cell className="align-top">
                <div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" onPress={() => openEditModal(item)}>
                    Изменить
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-danger"
                    onPress={() => void handleDelete(item)}
                  >
                    Удалить
                  </Button>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          aria-label={`Поиск: ${config.title}`}
          variant="primary"
          className="w-full sm:min-w-[280px] sm:max-w-md"
          value={searchDraft}
          onChange={setSearchDraft}
        >
          <SearchField.Group className="w-full">
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder={config.searchPlaceholder} />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>

        <Button variant="primary" size="sm" className="shrink-0" onPress={openCreateModal}>
          {config.addLabel}
        </Button>
      </div>

      {renderTableBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          itemsPerPage={itemsPerPage}
          isLoading={loading}
          onPageChange={handlePageChange}
        />
      ) : null}

      <Modal.Backdrop isOpen={modalOpen} onOpenChange={setModalOpen}>
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-lg">
            <Modal.Header>
              <Modal.Heading>
                {editingItem
                  ? `Редактировать: ${config.getItemName(editingItem)}`
                  : config.addLabel}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <div className="flex flex-col gap-4">
                {config.renderForm(draft, setDraft)}
              </div>
            </Modal.Body>
            <div className="flex justify-end gap-2 px-1 py-4">
              <Button
                type="button"
                variant="secondary"
                isDisabled={saving}
                onPress={() => setModalOpen(false)}
              >
                Отмена
              </Button>
              <Button
                type="button"
                variant="primary"
                isDisabled={!config.isDraftValid(draft) || saving}
                isPending={saving}
                onPress={() => void handleSave()}
              >
                {editingItem ? 'Сохранить' : 'Создать'}
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
