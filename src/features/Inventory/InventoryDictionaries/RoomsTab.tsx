'use client';

import { Input, Label, Table, TextField } from '@heroui/react';

import type { InventoryRoom } from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface RoomDraft {
  name: string;
  note: string;
}

function renderCells(item: InventoryRoom) {
  return (
    <>
      <Table.Cell className="align-top">
        <span className="text-sm font-medium">{item.name}</span>
      </Table.Cell>
      <Table.Cell className="align-top">
        <span className="text-muted text-sm">{item.note?.trim() || '—'}</span>
      </Table.Cell>
    </>
  );
}

function renderForm(draft: RoomDraft, setDraft: (draft: RoomDraft) => void) {
  return (
    <>
      <TextField>
        <Label>Название</Label>
        <Input
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          placeholder="Например: Кабинет 214"
        />
      </TextField>
      <TextField>
        <Label>Примечание</Label>
        <Input
          value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })}
        />
      </TextField>
    </>
  );
}

const config: DictionaryTabConfig<InventoryRoom, RoomDraft> = {
  dictionary: 'rooms',
  title: 'Кабинеты',
  addLabel: 'Добавить кабинет',
  searchPlaceholder: 'Поиск по кабинетам…',
  emptyTitle: 'Кабинетов пока нет',
  columns: [
    { id: 'name', name: 'Название', className: 'min-w-[200px] w-[50%]' },
    { id: 'note', name: 'Примечание', className: 'w-[40%]' },
  ],
  createDraft: () => ({ name: '', note: '' }),
  draftFromItem: (item) => ({ name: item.name, note: item.note ?? '' }),
  toPayload: (draft) => ({
    name: draft.name.trim(),
    note: draft.note.trim() || null,
  }),
  isDraftValid: (draft) => draft.name.trim().length > 0,
  renderCells,
  renderForm,
  getItemName: (item) => item.name,
};

export function RoomsTab() {
  return <DictionaryTab config={config} />;
}
