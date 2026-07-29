'use client';

import { SquareListUl, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Checkbox,
  Chip,
  Input,
  Label,
  ListBox,
  SearchField,
  Select,
  Spinner,
  Table,
  TextArea,
  TextField,
} from '@heroui/react';
import { EmptyState, Sheet } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { Pagination } from '@/components/Pagination';
import { TableCommon } from '@/components/TableCommon';
import { WAREHOUSE_PAGE_SIZE, WAREHOUSE_SEARCH_DEBOUNCE_MS } from '@/features/Warehouse/constants';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { setWarehouseItemFilters } from '@/redux/warehouse/warehouseSlice';
import { fetchWarehouseItems, patchWarehouseItem } from '@/redux/warehouse/warehouseThunk';
import type { WarehouseItem, WarehouseItemPatch } from '@/types/features/warehouse';

const TABLE_COLUMNS = [
  { id: 'name', name: 'Наименование', className: 'min-w-[280px] w-[38%]' },
  { id: 'area', name: 'Раздел', className: 'min-w-[130px] w-[13%]' },
  { id: 'unit', name: 'Единица', className: 'min-w-[100px] w-[10%]' },
  { id: 'note', name: 'Примечание', className: 'min-w-[220px] w-[29%]' },
  { id: 'actions', name: '', className: 'min-w-[110px] w-[10%]' },
] as const;

/**
 * Кто вправе править каталог. Совпадает с `CanWrite` на бэкенде
 * (`internal/auth/roles.go`: администратор инвентаризации или МОЛ), поэтому
 * наблюдатель не увидит кнопку, которая всё равно вернула бы ему 403.
 * ROLE_ADMIN получает права инвентаризации через иерархию, но в токене лежит
 * сырым, без разворота — поэтому проверяется отдельно.
 */
const ITEM_EDIT_ROLES = ['ROLE_ADMIN', 'ROLE_INVENTORY_ADMIN', 'ROLE_INVENTORY_MOL'];

/**
 * Раздел каталога — ЗАКРЫТЫЙ перечень из трёх значений (`internal/model/model.go`,
 * `ValidArea`; в базе тот же CHECK на `wh_item.area`). Свободный ввод сюда нельзя:
 * и список, и правка отвечают `invalid_area` на всё, чего здесь нет.
 *
 * Список лежит в этом файле, а не в `constants.ts`: соседние экраны модуля пишутся
 * параллельно, и общее место для перечня заводит заказчик при сведении.
 */
const WAREHOUSE_AREA_CHOICES: readonly { value: string; label: string }[] = [
  { value: 'it', label: 'ИТ' },
  { value: 'procurement', label: 'Снабжение' },
  { value: 'facility', label: 'Хозяйство' },
];

/** Ключ «раздел не задан» в списке правки: пустая строка — это уже значение для бэкенда. */
const CLEAR_AREA_KEY = '__clear__';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[38vw] lg:max-w-[38vw]';

/** Неизвестный код раздела показываем сырым: он полезнее прочерка. */
function areaLabel(area: string | null): string {
  if (area === null) {
    return '—';
  }

  return WAREHOUSE_AREA_CHOICES.find((choice) => choice.value === area)?.label ?? area;
}

/** Значение характеристики может быть объектом — печатаем его как JSON, а не `[object Object]`. */
function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

/**
 * Характеристики, которые безопасно править текстовым полем, — только строковые.
 * Число, флаг и вложенный объект остаются на показ: набранное в поле уехало бы
 * на бэкенд строкой и молча сменило бы тип значения.
 */
function textAttributes(attributes: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (typeof value === 'string') {
      out[key] = value;
    }
  }

  return out;
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm break-words">{value ?? '—'}</span>
    </div>
  );
}

/**
 * Карточка позиции каталога: раздел, единица, примечание и характеристики.
 *
 * Почему панель, а не отдельная страница: каталог листают подряд, и уход на
 * страницу правки терял бы и место в списке, и фильтры. Ровно тот же приём
 * применён в техкарте холдинга и в решении по расхождению.
 *
 * Наблюдателю (`ROLE_INVENTORY_VIEWER`) панель открывается только на чтение:
 * PATCH ему вернул бы 403, а характеристики в таблицу не помещаются, и без
 * панели он их не увидел бы вовсе.
 */
function ItemEditSheet({
  item,
  canWrite,
  onClose,
}: {
  item: WarehouseItem | null;
  canWrite: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();

  const [area, setArea] = useState<string | null>(null);
  const [unit, setUnit] = useState('');
  const [note, setNote] = useState('');
  const [attributeDrafts, setAttributeDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Панель переиспользуется для разных позиций, поэтому поля подтягиваются заново
  // на каждую: иначе единица от предыдущей позиции осталась бы в форме и уехала
  // бы не в ту строку.
  useEffect(() => {
    setArea(item?.area ?? null);
    setUnit(item?.unit ?? '');
    setNote(item?.note ?? '');
    setAttributeDrafts(textAttributes(item?.attributes ?? {}));
  }, [item]);

  const attributeEntries: [string, unknown][] =
    item === null ? [] : Object.entries(item.attributes);
  const hasNonTextAttribute = attributeEntries.some(([, value]) => typeof value !== 'string');

  /**
   * Патч только из того, что действительно изменилось.
   *
   * ⚠ Очистка поля — ПУСТАЯ СТРОКА, а не `null`: на `null` бэкенд не входит
   * в ветку обновления и молча ничего не меняет (см. `WarehouseItemPatch`).
   */
  const buildPatch = (row: WarehouseItem): WarehouseItemPatch => {
    const patch: WarehouseItemPatch = {};

    const nextArea = area ?? '';
    if (nextArea !== (row.area ?? '')) {
      patch.area = nextArea;
    }
    const nextUnit = unit.trim();
    if (nextUnit !== (row.unit ?? '')) {
      patch.unit = nextUnit;
    }
    const nextNote = note.trim();
    if (nextNote !== (row.note ?? '')) {
      patch.note = nextNote;
    }

    const saved = textAttributes(row.attributes);
    if (Object.keys(saved).some((key) => attributeDrafts[key] !== saved[key])) {
      // Бэкенд пишет объект характеристик ЦЕЛИКОМ, а не сливает его с прежним.
      // Поэтому отправляем все ключи позиции, а не только текстовые: иначе
      // правка одной строки стёрла бы числа, флаги и вложенные объекты.
      patch.attributes = { ...row.attributes, ...attributeDrafts };
    }

    return patch;
  };

  const handleSubmit = () => {
    if (item === null) {
      return;
    }

    const patch = buildPatch(item);
    // Пустой патч бэкенд встречает ошибкой `update_fields_required`, то есть
    // красным тостом на действие, которым ничего и не меняли.
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    void dispatch(patchWarehouseItem(item.id, patch))
      .then(() => {
        // Перезапрос не нужен: `warehouseItemPatched` кладёт ответ бэкенда прямо
        // в строку списка, и таблица обновляется без второго похода на сервер.
        onClose();
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch.
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Sheet
      isOpen={item !== null}
      placement="right"
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={onClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {item ? item.name : 'Позиция каталога'}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {item === null ? null : (
                <div className="flex flex-col gap-6">
                  {/*
                    Наименование только на показ: `UpdateItemRequest` его не принимает,
                    и это не упущение — под уникальным нормализованным именем позиции
                    склеиваются между выгрузками, переименование расщепило бы каталог.
                  */}
                  <section className="border-border rounded-xl border p-3">
                    <Field label="Наименование" value={item.name} />
                    <p className="text-muted mt-1 text-xs">
                      Название меняется только импортом: по нему позиции сводятся между
                      выгрузками.
                    </p>
                  </section>

                  {canWrite ? (
                    <>
                      <Select
                        aria-label="Раздел"
                        className="w-full"
                        isDisabled={saving}
                        value={area ?? CLEAR_AREA_KEY}
                        onChange={(key: Key | null) => {
                          if (key === null) {
                            return;
                          }
                          const value = String(key);
                          setArea(value === CLEAR_AREA_KEY ? null : value);
                        }}
                      >
                        <Label>Раздел</Label>
                        <Select.Trigger>
                          <Select.Value />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            <ListBox.Item id={CLEAR_AREA_KEY} textValue="Не задан">
                              Не задан
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                            {WAREHOUSE_AREA_CHOICES.map((choice) => (
                              <ListBox.Item
                                key={choice.value}
                                id={choice.value}
                                textValue={choice.label}
                              >
                                {choice.label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select>

                      <TextField className="w-full" isDisabled={saving} name="item-unit">
                        <Label>Единица измерения</Label>
                        <Input
                          placeholder="шт, компл, м"
                          value={unit}
                          variant="secondary"
                          onChange={(event) => setUnit(event.target.value)}
                        />
                        <p className="text-muted mt-1 text-xs">
                          Пустое поле очищает единицу.
                        </p>
                      </TextField>

                      <TextField className="w-full" isDisabled={saving} name="item-note">
                        <Label>Примечание</Label>
                        <TextArea
                          placeholder="Что полезно знать об этой позиции"
                          rows={3}
                          value={note}
                          variant="secondary"
                          onChange={(event) => setNote(event.target.value)}
                        />
                      </TextField>
                    </>
                  ) : (
                    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Раздел" value={areaLabel(item.area)} />
                      <Field label="Единица измерения" value={item.unit} />
                      <Field label="Примечание" value={item.note} />
                    </section>
                  )}

                  <section className="flex flex-col gap-2">
                    <h2 className="text-foreground text-sm font-semibold">Характеристики</h2>
                    {attributeEntries.length === 0 ? (
                      <p className="text-muted text-sm">
                        Характеристик нет. Их набор задаёт импорт — вручную новые ключи
                        здесь не заводятся.
                      </p>
                    ) : (
                      <dl className="border-border divide-border divide-y rounded-xl border">
                        {attributeEntries.map(([key, value]) => (
                          <div key={key} className="flex flex-wrap items-center gap-2 px-3 py-2">
                            <dt className="text-muted min-w-[140px] text-xs">{key}</dt>
                            <dd className="min-w-0 flex-1">
                              {canWrite && typeof value === 'string' ? (
                                <TextField
                                  className="w-full"
                                  isDisabled={saving}
                                  name={`item-attribute-${key}`}
                                >
                                  <Input
                                    aria-label={`Характеристика «${key}»`}
                                    value={attributeDrafts[key] ?? ''}
                                    variant="secondary"
                                    onChange={(event) =>
                                      setAttributeDrafts((prev) => ({
                                        ...prev,
                                        [key]: event.target.value,
                                      }))
                                    }
                                  />
                                </TextField>
                              ) : (
                                <span className="text-foreground text-sm break-words">
                                  {formatAttributeValue(value)}
                                </span>
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {canWrite && hasNonTextAttribute ? (
                      <p className="text-muted text-xs">
                        Числа, флаги и вложенные объекты показаны как есть: текстовое поле
                        сменило бы им тип. Такие значения правит импорт.
                      </p>
                    ) : null}
                  </section>
                </div>
              )}
            </Sheet.Body>

            <Sheet.Footer className="border-separator shrink-0 border-t px-4 py-3 sm:px-6">
              <div className="flex w-full justify-end gap-2">
                <Button isDisabled={saving} variant="secondary" onPress={onClose}>
                  {canWrite ? 'Отмена' : 'Закрыть'}
                </Button>
                {canWrite ? (
                  <Button
                    isDisabled={saving || item === null}
                    variant="primary"
                    onPress={handleSubmit}
                  >
                    {saving ? <Spinner size="sm" color="accent" /> : null}
                    Сохранить
                  </Button>
                ) : null}
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

/**
 * Фильтры каталога. Ничего не грузят сами: кладут значения в стор, а перезапрос
 * делает таблица по изменению фильтров — иначе на каждый чих уходило бы
 * два запроса.
 *
 * Фильтры каталога отдельные от фильтров обхода (`WarehouseFilters`): у обхода
 * свои поля — кабинет, «не считали», — и общий срез склеил бы два несвязанных
 * экрана, а поиск на одном сбрасывал бы страницу на другом.
 */
function ItemsFilters() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector((state) => state.warehouse.items.filters);

  const [searchDraft, setSearchDraft] = useState(filters.search);

  useEffect(() => {
    setSearchDraft(filters.search);
  }, [filters.search]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (searchDraft === filters.search) {
        return;
      }
      dispatch(setWarehouseItemFilters({ search: searchDraft }));
    }, WAREHOUSE_SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [dispatch, filters.search, searchDraft]);

  return (
    <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <SearchField
        aria-label="Поиск по наименованию"
        className="w-full lg:max-w-md"
        value={searchDraft}
        variant="primary"
        onChange={setSearchDraft}
      >
        <SearchField.Group className="w-full">
          <SearchField.SearchIcon />
          <SearchField.Input className="w-full" placeholder="Поиск по наименованию…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-end lg:w-auto">
        <Select
          aria-label="Раздел"
          className="w-full sm:w-[220px]"
          placeholder="Все разделы"
          value={filters.area || null}
          onChange={(key: Key | null) =>
            dispatch(setWarehouseItemFilters({ area: key === null ? '' : String(key) }))
          }
        >
          <Label>Раздел</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {/*
                Выбрать «без раздела» нельзя, и пункта для этого нет: ручка
                фильтрует по равенству, а пустое значение читает как «не фильтруем».
                Пункт «Без раздела» показывал бы весь каталог и врал бы оператору.
              */}
              <ListBox.Item id="" textValue="— Все —">
                — Все —
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {WAREHOUSE_AREA_CHOICES.map((choice) => (
                <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                  {choice.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <div className="flex flex-col gap-2 sm:pb-2">
          <Checkbox
            className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
            isSelected={filters.onlyUnallocated}
            onChange={(value) =>
              dispatch(setWarehouseItemFilters({ onlyUnallocated: Boolean(value) }))
            }
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content className="flex items-center select-none">
              Есть на складе
            </Checkbox.Content>
          </Checkbox>

          <Checkbox
            className="text-foreground flex cursor-pointer items-center gap-2.5 text-sm"
            isSelected={filters.onlyLosses}
            onChange={(value) => dispatch(setWarehouseItemFilters({ onlyLosses: Boolean(value) }))}
          >
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            <Checkbox.Content className="flex items-center select-none">
              Есть расхождения
            </Checkbox.Content>
          </Checkbox>
        </div>
      </div>
    </div>
  );
}

/** Каталог позиций: что вообще бывает на предприятии, в отличие от обхода — за кем числится. */
export function ItemsTable() {
  const dispatch = useAppDispatch();
  const { rows, pagination, offset, filters, loading, error } = useAppSelector(
    (state) => state.warehouse.items,
  );
  const roles = useAppSelector((state) => state.auth.user?.roles ?? []);

  const canWrite = roles.some((role) => ITEM_EDIT_ROLES.includes(role));

  /**
   * Открытая позиция хранится идентификатором, а не копией строки: после PATCH
   * стор кладёт в список ответ бэкенда, и снимок в локальном состоянии стал бы
   * устаревшим — панель показывала бы старые значения поверх новых.
   */
  const [editingId, setEditingId] = useState<number | null>(null);
  const editing = rows.find((row) => row.id === editingId) ?? null;

  // Единственная точка перезапроса каталога: фильтры ведут сюда, поэтому
  // на одно действие оператора уходит ровно один запрос. Смена фильтров
  // возвращает на первую страницу — смещение прежнего списка к новому
  // условию не относится.
  useEffect(() => {
    void dispatch(fetchWarehouseItems({ offset: 0 })).catch(() => {
      // Ошибка уже показана toast-ом в apiFetch.
    });
  }, [dispatch, filters]);

  const total = pagination?.total ?? 0;
  const limit = pagination?.limit ?? WAREHOUSE_PAGE_SIZE;
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = total === 0 ? 1 : Math.ceil(total / limit);
  const hasFilters =
    filters.search.trim() !== '' ||
    filters.area !== '' ||
    filters.onlyUnallocated ||
    filters.onlyLosses;

  const renderBody = () => {
    if (loading && rows.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    // Пустой список после ошибки — это не «ничего не нашлось»: показать здесь
    // пустое состояние значило бы соврать, что каталог пуст.
    if (!loading && rows.length === 0 && error !== null) {
      return (
        <p className="text-danger py-8 text-sm" role="alert">
          Не удалось загрузить каталог: {error}
        </p>
      );
    }

    if (!loading && rows.length === 0) {
      return (
        <EmptyState>
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <SquareListUl className="size-6" />
            </EmptyState.Media>
            <EmptyState.Title>
              {hasFilters ? 'По фильтрам ничего нет' : 'Каталог пуст'}
            </EmptyState.Title>
            <EmptyState.Description>
              {hasFilters
                ? 'Условия складываются: позиция должна подойти сразу под все. Снимите «есть на складе» или «есть расхождения» либо очистите поиск.'
                : 'Позиции заводит импорт выгрузок — вручную каталог не наполняется.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <TableCommon ariaLabel="Каталог позиций" contentClassName="min-w-[900px]">
        <Table.Header columns={[...TABLE_COLUMNS]}>
          {(column) => (
            <Table.Column isRowHeader={column.id === 'name'} className={column.className}>
              {column.name}
            </Table.Column>
          )}
        </Table.Header>
        <Table.Body>
          {rows.map((row, index) => (
            <Table.Row
              key={row.id}
              id={String(row.id)}
              className={index === rows.length - 1 ? '[&_td]:border-b-0' : ''}
            >
              <Table.Cell className="align-top">
                <span className="text-sm font-medium break-words">{row.name}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                {row.area === null ? (
                  // Раздел не проставлен ни одной выгрузкой — это рабочее состояние,
                  // а не ошибка: классифицируют позиции уже здесь, руками.
                  <span className="text-muted text-sm">не задан</span>
                ) : (
                  <Chip size="sm" variant="soft">
                    {areaLabel(row.area)}
                  </Chip>
                )}
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-sm">{row.unit ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <span className="text-muted text-sm break-words">{row.note ?? '—'}</span>
              </Table.Cell>
              <Table.Cell className="align-top">
                <Button
                  className="whitespace-nowrap"
                  size="sm"
                  variant="secondary"
                  onPress={() => setEditingId(row.id)}
                >
                  {canWrite ? 'Изменить' : 'Открыть'}
                </Button>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </TableCommon>
    );
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <ItemsFilters />

      {renderBody()}

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          isLoading={loading}
          itemsPerPage={limit}
          totalItems={total}
          totalPages={totalPages}
          onPageChange={(page) => {
            void dispatch(fetchWarehouseItems({ offset: (page - 1) * limit })).catch(() => {
              // Ошибка уже показана toast-ом в apiFetch.
            });
          }}
        />
      ) : null}

      <ItemEditSheet canWrite={canWrite} item={editing} onClose={() => setEditingId(null)} />
    </div>
  );
}
