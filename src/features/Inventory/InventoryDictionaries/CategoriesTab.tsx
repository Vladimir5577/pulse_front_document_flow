'use client';

import { Checkbox, Input, Label, Table, TextField } from '@heroui/react';

import type { InventoryCategory } from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface CategoryDraft {
  name: string;
  requiresDeviceCard: boolean;
  note: string;
}

function renderCells(item: InventoryCategory) {
  return (
    <>
      <Table.Cell className="align-top">
        <span className="text-sm font-medium">{item.name}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.requires_device_card ? 'Да' : 'Нет'}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.note?.trim() || '—'}</span>
      </Table.Cell>
    </>
  );
}

function renderForm(draft: CategoryDraft, setDraft: (draft: CategoryDraft) => void) {
  return (
    <>
      <TextField>
        <Label>Название</Label>
        <Input
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          placeholder="Например: Оргтехника"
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
        isSelected={draft.requiresDeviceCard}
        onChange={(value) => setDraft({ ...draft, requiresDeviceCard: Boolean(value) })}
        className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer"
      >
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Checkbox.Content className="flex items-center select-none">
          Требуется карточка устройства
        </Checkbox.Content>
      </Checkbox>
    </>
  );
}

const config: DictionaryTabConfig<InventoryCategory, CategoryDraft> = {
  dictionary: 'categories',
  title: 'Категории',
  addLabel: 'Добавить категорию',
  searchPlaceholder: 'Поиск по категориям…',
  emptyTitle: 'Категорий пока нет',
  columns: [
    { id: 'name', name: 'Название', className: 'min-w-[200px] w-[40%]' },
    { id: 'requiresDeviceCard', name: 'Карточка устройства', className: 'w-[20%]' },
    { id: 'note', name: 'Примечание', className: 'w-[30%]' },
  ],
  createDraft: () => ({ name: '', requiresDeviceCard: false, note: '' }),
  draftFromItem: (item) => ({
    name: item.name,
    requiresDeviceCard: item.requires_device_card,
    note: item.note ?? '',
  }),
  toPayload: (draft) => ({
    name: draft.name.trim(),
    requires_device_card: draft.requiresDeviceCard,
    note: draft.note.trim() || null,
  }),
  isDraftValid: (draft) => draft.name.trim().length > 0,
  renderCells,
  renderForm,
  getItemName: (item) => item.name,
};

export function CategoriesTab() {
  return <DictionaryTab config={config} />;
}
