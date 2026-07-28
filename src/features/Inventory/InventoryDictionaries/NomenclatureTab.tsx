'use client';

import type { Key } from '@heroui/react';
import { Checkbox, Input, Label, ListBox, Select, Table, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { INVENTORY_UNIT_CHOICES } from '@/features/Inventory/constants';
import { inventoryUrl } from '@/features/Inventory/inventoryApi';
import { apiFetch } from '@/lib/api';
import { useAppSelector } from '@/redux/hooks';
import type {
  InventoryCategory,
  InventoryNomenclature,
  InventoryUnitValue,
} from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface NomenclatureDraft {
  name: string;
  categoryId: string;
  unit: InventoryUnitValue;
  isConsumable: boolean;
  code1c: string;
  note: string;
}

function renderCells(item: InventoryNomenclature) {
  return (
    <>
      <Table.Cell className="align-top">
        <span className="text-sm font-medium">{item.name}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.category?.name ?? '—'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.unit.label}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.is_consumable ? 'Да' : 'Нет'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.code_1c?.trim() || '—'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.note?.trim() || '—'}</span>
      </Table.Cell>
    </>
  );
}

/** Справочник категорий для select-а формы (одноразовая подгрузка, вне редакса). */
function useCategoryOptions() {
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);

  useEffect(() => {
    let cancelled = false;

    apiFetch<{ categories?: InventoryCategory[] }>(
      inventoryUrl('/categories', new URLSearchParams({ page: '1', page_size: '100' })),
      {
        method: 'GET',
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    )
      .then((response) => {
        if (!cancelled) {
          setCategories(Array.isArray(response.categories) ? response.categories : []);
        }
      })
      .catch(() => {
        // Ошибка уже показана toast-ом в apiFetch; select просто останется пустым.
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return categories;
}

function NomenclatureTabInner() {
  const categories = useCategoryOptions();

  const renderForm = (draft: NomenclatureDraft, setDraft: (draft: NomenclatureDraft) => void) => (
    <>
      <TextField>
        <Label>Название</Label>
        <Input
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          placeholder="Например: Бумага А4"
        />
      </TextField>

      <Select
        className="w-full"
        placeholder="Выберите категорию"
        value={draft.categoryId || null}
        onChange={(next: Key | null) =>
          setDraft({ ...draft, categoryId: next ? String(next) : '' })
        }
        aria-label="Категория"
      >
        <Label>Категория</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {categories.map((category) => (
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

      <Select
        className="w-full"
        value={draft.unit}
        onChange={(next: Key | null) =>
          setDraft({ ...draft, unit: (next ? String(next) : 'PCS') as InventoryUnitValue })
        }
        aria-label="Единица измерения"
      >
        <Label>Единица измерения</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {INVENTORY_UNIT_CHOICES.map((choice) => (
              <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                {choice.label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>

      <TextField>
        <Label>Код 1С</Label>
        <Input
          value={draft.code1c}
          onChange={(event) => setDraft({ ...draft, code1c: event.target.value })}
        />
      </TextField>

      <TextField>
        <Label>Примечание</Label>
        <Input
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </TextField>

      <Checkbox
        isSelected={draft.isConsumable}
        onChange={(value) => setDraft({ ...draft, isConsumable: Boolean(value) })}
        className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer"
      >
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Content className="flex items-center select-none">
          Расходник
        </Checkbox.Content>
      </Checkbox>
    </>
  );

  const config: DictionaryTabConfig<InventoryNomenclature, NomenclatureDraft> = {
    dictionary: 'nomenclature',
    title: 'Номенклатура',
    addLabel: 'Добавить номенклатуру',
    searchPlaceholder: 'Поиск по номенклатуре…',
    emptyTitle: 'Номенклатуры пока нет',
    columns: [
      { id: 'name', name: 'Название', className: 'min-w-[200px] w-[30%]' },
      { id: 'category', name: 'Категория', className: 'w-[18%]' },
      { id: 'unit', name: 'Ед.', className: 'w-[8%]' },
      { id: 'isConsumable', name: 'Расходник', className: 'w-[12%]' },
      { id: 'code1c', name: 'Код 1С', className: 'w-[12%]' },
      { id: 'note', name: 'Примечание', className: 'w-[20%]' },
    ],
    createDraft: () => ({
      name: '',
      categoryId: '',
      unit: 'PCS',
      isConsumable: false,
      code1c: '',
      note: '',
    }),
    draftFromItem: (item) => ({
      name: item.name,
      categoryId: item.category ? String(item.category.id) : '',
      unit: item.unit.value,
      isConsumable: item.is_consumable,
      code1c: item.code_1c ?? '',
      note: item.note ?? '',
    }),
    toPayload: (draft) => ({
      name: draft.name.trim(),
      category_id: draft.categoryId ? Number(draft.categoryId) : null,
      unit: draft.unit,
      is_consumable: draft.isConsumable,
      code_1c: draft.code1c.trim() || null,
      note: draft.note.trim() || null,
    }),
    isDraftValid: (draft) => draft.name.trim().length > 0,
    renderCells,
    renderForm,
    getItemName: (item) => item.name,
  };

  return <DictionaryTab config={config} />;
}

export function NomenclatureTab() {
  return <NomenclatureTabInner />;
}
