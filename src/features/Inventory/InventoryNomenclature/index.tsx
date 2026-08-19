'use client';

import { Boxes3, Pencil, TrashBin } from '@gravity-ui/icons';
import type { Key, SortDescriptor } from '@heroui/react';
import {
  Button,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  Skeleton,
  Table,
  TextField,
} from '@heroui/react';
import { EmptyState, Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { formatDayMonthTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { inventoryNomenclatureSearchChanged, inventoryNomenclatureSortChanged } from '@/redux/inventory/inventorySlice';
import {
  deleteInventoryNomenclature,
  fetchInventoryCategories,
  fetchInventoryNomenclature,
  saveInventoryNomenclature,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryNomenclature, InventoryNomenclatureSortColumn } from '@/types/features/inventory';

import { InventoryNav } from '../components/InventoryNav';
import { InventorySheet } from '../components/InventorySheet';
import { InventorySortHeader } from '../components/InventorySortHeader';
import { DEFAULT_INVENTORY_PAGE_SIZE, INVENTORY_ADMIN_ROLES, INVENTORY_NO_CATEGORY } from '../constants';
import { useNomenclaturePageUrl } from '../hooks/useNomenclaturePageUrl';

/** Как в пикере вида: пауза, чтобы набор не превратился в запрос на каждую букву. */
const SEARCH_DEBOUNCE_MS = 500;

const SORTABLE_COLUMNS = new Set<string>(['name', 'createdAt']);

/**
 * Справочник видов имущества. Правит только главный администратор: справочник общий
 * на всю компанию, и именно свободный ввод наименований он и заменяет.
 */
export default function InventoryNomenclature() {
  const dispatch = useAppDispatch();
  const {
    nomenclature,
    nomenclatureLoading,
    nomenclatureTotal,
    categories,
  } = useAppSelector((state) => state.inventory);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canManage = INVENTORY_ADMIN_ROLES.some((role) => userRoles.includes(role));
  const confirmDialog = useConfirm();
  const { pageFromUrl, searchFromUrl, sortFromUrl, setNomenclatureUrl } = useNomenclaturePageUrl();

  const [isDialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryNomenclature | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(INVENTORY_NO_CATEGORY);
  const [isSubmitting, setSubmitting] = useState(false);
  const [searchDraft, setSearchDraft] = useState(searchFromUrl);
  const totalPages = Math.max(1, Math.ceil(nomenclatureTotal / DEFAULT_INVENTORY_PAGE_SIZE));
  const urlWriteRef = useRef({ searchFromUrl, sortFromUrl, setNomenclatureUrl });
  urlWriteRef.current = { searchFromUrl, sortFromUrl, setNomenclatureUrl };

  useEffect(() => {
    setSearchDraft(searchFromUrl);
  }, [searchFromUrl]);

  useEffect(() => {
    void dispatch(fetchInventoryCategories());
  }, [dispatch]);

  useEffect(() => {
    dispatch(inventoryNomenclatureSearchChanged(searchFromUrl));
    dispatch(inventoryNomenclatureSortChanged(sortFromUrl));
    void dispatch(fetchInventoryNomenclature(pageFromUrl));
  }, [dispatch, pageFromUrl, searchFromUrl, sortFromUrl.column, sortFromUrl.direction]);

  useEffect(() => {
    if (searchDraft === searchFromUrl) return;

    const timer = window.setTimeout(() => {
      const { sortFromUrl: sort, setNomenclatureUrl: write } = urlWriteRef.current;
      write(searchDraft, sort, 1);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [searchDraft, searchFromUrl]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setNomenclatureUrl(searchFromUrl, sortFromUrl, nextPage);
    },
    [searchFromUrl, setNomenclatureUrl, sortFromUrl],
  );

  const sortDescriptor = useMemo<SortDescriptor>(
    () => ({
      column: sortFromUrl.column,
      direction: sortFromUrl.direction === 'ASC' ? 'ascending' : 'descending',
    }),
    [sortFromUrl.column, sortFromUrl.direction],
  );

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      const column = String(descriptor.column);
      if (!SORTABLE_COLUMNS.has(column)) return;

      setNomenclatureUrl(
        searchFromUrl,
        {
          column: column as InventoryNomenclatureSortColumn,
          direction: descriptor.direction === 'ascending' ? 'ASC' : 'DESC',
        },
        1,
      );
    },
    [searchFromUrl, setNomenclatureUrl],
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setName('');
    setCategoryId(INVENTORY_NO_CATEGORY);
    setDialogOpen(true);
  }, []);

  const openEdit = useCallback((item: InventoryNomenclature) => {
    setEditing(item);
    setName(item.name);
    setCategoryId(item.category ? String(item.category.id) : INVENTORY_NO_CATEGORY);
    setDialogOpen(true);
  }, []);

  const handleSubmit = useCallback(async () => {
    const trimmed = name.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      await dispatch(
        saveInventoryNomenclature(editing?.id ?? null, {
          name: trimmed,
          categoryId: categoryId === INVENTORY_NO_CATEGORY ? null : Number(categoryId),
        }),
      );
      toast.success(editing ? 'Вид имущества обновлён' : 'Вид имущества добавлен');
      setDialogOpen(false);
      void dispatch(fetchInventoryNomenclature(pageFromUrl));
    } catch {
      // apiFetch уже показал тост: чаще всего имя занято другим видом
    } finally {
      setSubmitting(false);
    }
  }, [categoryId, dispatch, editing, name, pageFromUrl]);

  const handleDelete = useCallback(
    async (item: InventoryNomenclature) => {
      const ok = await confirmDialog({
        title: 'Удалить вид имущества?',
        message: `«${item.name}» исчезнет из справочника. Удалить получится только `
          + 'тот вид, по которому не заведено ни одной позиции — иначе сервер откажет. '
          + 'Чтобы освободить вид, переведите его позиции на другой во вкладке «Операции».',
        confirmLabel: 'Удалить',
        danger: true,
      });
      if (!ok) return;

      try {
        await dispatch(deleteInventoryNomenclature(item.id));
        toast.success('Вид имущества удалён');
        void dispatch(fetchInventoryNomenclature(pageFromUrl));
      } catch {
        // apiFetch уже показал тост: скорее всего по виду заведено имущество
      }
    },
    [confirmDialog, dispatch, pageFromUrl],
  );

  if (!canManage) {
    return (
      <div className="p-4 text-sm text-danger">
        Справочником видов имущества распоряжается главный администратор.
      </div>
    );
  }

  const activeCategories = categories.filter(
    (category) => category.isActive || String(category.id) === categoryId,
  );

  return (
    <div className="flex w-full min-w-0 flex-col px-2 pt-3 pb-0 md:px-6">
      <InventoryNav />
      <Widget className="flex w-full min-w-0 flex-col gap-4 p-4">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="w-full min-w-0 sm:w-72">
            <DocumentsFlowTextFilter
              aria-label="Поиск вида имущества"
              placeholder="Начните вводить наименование"
              value={searchDraft}
              onChange={setSearchDraft}
            />
          </div>
          <Button className="ml-auto shrink-0" variant="primary" size="sm" onPress={openCreate}>
            Добавить вид имущества
          </Button>
        </div>

        {nomenclatureLoading && nomenclature.length === 0 ? (
          <div className="space-y-1 px-2 py-3" aria-hidden>
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4 py-2.5">
                <Skeleton className="h-4 w-64 max-w-full flex-1 rounded" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
            ))}
          </div>
        ) : null}

        {!nomenclatureLoading && nomenclature.length === 0 ? (
          <EmptyState>
            <EmptyState.Header>
              <EmptyState.Media variant="icon">
                <Boxes3 className="size-6" />
              </EmptyState.Media>
              <EmptyState.Title>
                {searchDraft.trim() ? 'Ничего не найдено' : 'Видов имущества пока нет'}
              </EmptyState.Title>
              <EmptyState.Description>
                {searchDraft.trim()
                  ? 'Попробуйте изменить запрос.'
                  : 'Пока справочник пуст, завести позицию нельзя — вид обязателен. '
                    + 'Начните с того, чего у вас много: «Монитор», «Клавиатура», «Стол письменный».'}
              </EmptyState.Description>
            </EmptyState.Header>
            {!searchDraft.trim() ? (
              <EmptyState.Content>
                <Button variant="primary" size="sm" onPress={openCreate}>
                  Добавить вид имущества
                </Button>
              </EmptyState.Content>
            ) : null}
          </EmptyState>
        ) : null}

        {nomenclature.length > 0 ? (
          <Table variant="primary">
            <Table.ScrollContainer className="overflow-x-auto">
              <Table.Content
                aria-label="Виды имущества"
                className="w-full min-w-[920px]"
                sortDescriptor={sortDescriptor}
                onSortChange={handleSortChange}
              >
                <Table.Header className="[&_th]:bg-surface-secondary">
                  <Table.Column id="name" isRowHeader allowsSorting>
                    {({ sortDirection }) => (
                      <InventorySortHeader label="Наименование" sortDirection={sortDirection} />
                    )}
                  </Table.Column>
                  <Table.Column className="w-[200px]">Категория</Table.Column>
                  <Table.Column id="createdAt" className="w-[170px]" allowsSorting>
                    {({ sortDirection }) => (
                      <InventorySortHeader label="Дата добавления" sortDirection={sortDirection} />
                    )}
                  </Table.Column>
                  <Table.Column className="w-[110px]">Всего штук</Table.Column>
                  <Table.Column className="w-[150px]">Владелец назначен</Table.Column>
                  <Table.Column className="w-[120px]">Действия</Table.Column>
                </Table.Header>
                <Table.Body>
                  {nomenclature.map((item) => (
                    <Table.Row key={item.id} id={String(item.id)}>
                      <Table.Cell className="font-medium whitespace-normal break-words">
                        {item.name}
                      </Table.Cell>
                      <Table.Cell>
                        {item.category ? (
                          <span className="text-muted text-sm">{item.category.name}</span>
                        ) : (
                          <Chip size="sm" color="warning" variant="soft">
                            <Chip.Label>Без категории</Chip.Label>
                          </Chip>
                        )}
                      </Table.Cell>
                      <Table.Cell className="text-muted text-sm whitespace-nowrap">
                        {formatDayMonthTimeHumanized(item.createdAt)}
                      </Table.Cell>
                      <Table.Cell className="tabular-nums">{item.total ?? 0}</Table.Cell>
                      <Table.Cell className="tabular-nums">
                        {/* Второе число — сколько из них на руках. Остальные лежат
                            на складе: «на складе» это отсутствие владельца, не статус. */}
                        <span className={item.assigned ? undefined : 'text-muted'}>
                          {item.assigned ?? 0}
                        </span>
                        {item.total ? (
                          <span className="text-muted text-xs"> из {item.total}</span>
                        ) : null}
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex gap-1">
                          <ButtonIcon
                            label="Изменить вид имущества"
                            size="sm"
                            variant="ghost"
                            onPress={() => openEdit(item)}
                          >
                            <Pencil className="size-4" />
                          </ButtonIcon>
                          <ButtonIcon
                            label="Удалить вид имущества"
                            size="sm"
                            variant="ghost"
                            onPress={() => void handleDelete(item)}
                          >
                            <TrashBin className="size-4" />
                          </ButtonIcon>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        ) : null}

        {totalPages > 1 ? (
          <Pagination
            currentPage={pageFromUrl}
            totalPages={totalPages}
            totalItems={nomenclatureTotal}
            itemsPerPage={DEFAULT_INVENTORY_PAGE_SIZE}
            isLoading={nomenclatureLoading}
            onPageChange={handlePageChange}
          />
        ) : null}
      </Widget>

      <InventorySheet
        isOpen={isDialogOpen}
        title={editing ? 'Изменение вида имущества' : 'Новый вид имущества'}
        hint="Наименование уникально без учёта регистра: «Монитор Dell» и «монитор dell» — один вид. Смена категории здесь меняет её сразу у всех позиций этого вида."
        canSubmit={name.trim() !== ''}
        isSubmitting={isSubmitting}
        onOpenChange={setDialogOpen}
        onSubmit={() => void handleSubmit()}
      >
        <div className="flex flex-col gap-4">
          <TextField isRequired className="w-full">
            <Label>Наименование</Label>
            <Input
              fullWidth
              value={name}
              placeholder="Например: Монитор RDW2401K"
              onChange={(event) => setName(event.target.value)}
            />
          </TextField>

          <Select
            className="w-full"
            value={categoryId}
            onChange={(next: Key | null) =>
              setCategoryId(next ? String(next) : INVENTORY_NO_CATEGORY)}
            aria-label="Категория"
          >
            <Label>Категория</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={INVENTORY_NO_CATEGORY} textValue="Без категории">
                  Без категории
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {activeCategories.map((category) => (
                  <ListBox.Item
                    key={category.id}
                    id={String(category.id)}
                    textValue={category.name}
                  >
                    {category.name}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>
      </InventorySheet>
    </div>
  );
}
