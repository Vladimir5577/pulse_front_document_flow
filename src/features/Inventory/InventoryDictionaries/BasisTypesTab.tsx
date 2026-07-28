'use client';

import { Input, Label, Table, TextField } from '@heroui/react';

import type { InventoryBasisType } from '@/types/features/inventory';

import { DictionaryTab, type DictionaryTabConfig } from './DictionaryTab';

interface BasisTypeDraft {
  name: string;
}

function renderCells(item: InventoryBasisType) {
  return (
    <Table.Cell className="align-top">
      <span className="text-sm font-medium">{item.name}</span>
    </Table.Cell>
  );
}

function renderForm(draft: BasisTypeDraft, setDraft: (draft: BasisTypeDraft) => void) {
  return (
    <TextField>
      <Label>Название</Label>
      <Input
        value={draft.name}
        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        placeholder="Например: Акт списания"
      />
    </TextField>
  );
}

const config: DictionaryTabConfig<InventoryBasisType, BasisTypeDraft> = {
  dictionary: 'basisTypes',
  title: 'Типы оснований',
  addLabel: 'Добавить тип основания',
  searchPlaceholder: 'Поиск по типам оснований…',
  emptyTitle: 'Типов оснований пока нет',
  columns: [{ id: 'name', name: 'Название', className: 'min-w-[240px] w-[80%]' }],
  createDraft: () => ({ name: '' }),
  draftFromItem: (item) => ({ name: item.name }),
  toPayload: (draft) => ({ name: draft.name.trim() }),
  isDraftValid: (draft) => draft.name.trim().length > 0,
  renderCells,
  renderForm,
  getItemName: (item) => item.name,
};

export function BasisTypesTab() {
  return <DictionaryTab config={config} />;
}
