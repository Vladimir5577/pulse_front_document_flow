'use client';

import { CirclePlus } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Button,
  Input,
  Label,
  ListBox,
  Modal,
  SearchField,
  Select,
  Spinner,
  TextField,
} from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  saveInventoryNomenclature,
  searchInventoryNomenclature,
} from '@/redux/inventory/inventoryThunk';
import type { InventoryNomenclature } from '@/types/features/inventory';

import { INVENTORY_ADMIN_ROLES, INVENTORY_NO_CATEGORY } from '../../constants';

const SEARCH_DEBOUNCE_MS = 300;

export type InventoryNomenclatureDraft = {
  id: string;
  label: string;
};

type InventoryNomenclatureMultiPickerModalProps = {
  isOpen: boolean;
  value: InventoryNomenclatureDraft[];
  onApply: (next: InventoryNomenclatureDraft[]) => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * Тот же пикер вида имущества, что в операциях, но клик добавляет или снимает
 * строку, а не заменяет выбор.
 */
export function InventoryNomenclatureMultiPickerModal({
  isOpen,
  value,
  onApply,
  onOpenChange,
}: InventoryNomenclatureMultiPickerModalProps) {
  const dispatch = useAppDispatch();
  const { nomenclatureOptions, nomenclatureOptionsLoading, categories } = useAppSelector(
    (state) => state.inventory,
  );
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreate = INVENTORY_ADMIN_ROLES.some((role) => userRoles.includes(role));

  const [draft, setDraft] = useState(value);
  const [search, setSearch] = useState('');

  const [isCreating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategoryId, setNewCategoryId] = useState(INVENTORY_NO_CATEGORY);
  const [isSaving, setSaving] = useState(false);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setDraft(value);
      setSearch('');
      setCreating(false);
      setNewName('');
      setNewCategoryId(INVENTORY_NO_CATEGORY);
    }
  }

  useEffect(() => {
    if (!isOpen) return undefined;

    const timer = setTimeout(() => {
      void dispatch(searchInventoryNomenclature(search));
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [dispatch, isOpen, search]);

  const toggle = (option: InventoryNomenclature) => {
    const id = String(option.id);
    setDraft((prev) => {
      if (prev.some((row) => row.id === id)) {
        return prev.filter((row) => row.id !== id);
      }
      return [...prev, { id, label: option.name }];
    });
  };

  const selectCreated = (option: InventoryNomenclature) => {
    const id = String(option.id);
    setDraft((prev) =>
      prev.some((row) => row.id === id) ? prev : [...prev, { id, label: option.name }],
    );
  };

  const openCreate = () => {
    setNewName(search.trim());
    setNewCategoryId(INVENTORY_NO_CATEGORY);
    setCreating(true);
  };

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed || isSaving) return;

    setSaving(true);
    try {
      const created = await dispatch(
        saveInventoryNomenclature(null, {
          name: trimmed,
          categoryId: newCategoryId === INVENTORY_NO_CATEGORY ? null : Number(newCategoryId),
        }),
      );

      selectCreated(created);
      setCreating(false);
      toast.success('Вид имущества добавлен');
    } catch {
      setSearch(trimmed);
    } finally {
      setSaving(false);
    }
  };

  const activeCategories = categories.filter(
    (category) => category.isActive || String(category.id) === newCategoryId,
  );
  const selectedIds = new Set(draft.map((row) => row.id));
  const selectedLabels = draft.map((row) => row.label).join(', ');

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center" className="max-sm:items-stretch max-sm:p-0">
        <Modal.Dialog className="flex h-[80dvh] w-[96vw] max-w-xl flex-col max-sm:h-dvh max-sm:w-screen max-sm:rounded-none">
          <Modal.CloseTrigger />
          <Modal.Header className="shrink-0">
            <Modal.Heading className="pe-8 text-base">Вид имущества</Modal.Heading>
          </Modal.Header>

          <Modal.Body className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-1">
            <SearchField
              aria-label="Поиск вида имущества"
              className="shrink-0"
              value={search}
              onChange={setSearch}
            >
              <SearchField.Group className="w-full">
                <SearchField.SearchIcon />
                <SearchField.Input placeholder="Начните вводить наименование" />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            {canCreate && !isCreating ? (
              <Button
                size="sm"
                variant="secondary"
                className="shrink-0 self-start"
                onPress={openCreate}
              >
                <CirclePlus className="text-accent size-4" />
                <span>{search.trim() ? `Завести «${search.trim()}»` : 'Завести вид имущества'}</span>
              </Button>
            ) : null}

            {canCreate && isCreating ? (
              <div className="border-border bg-default/30 shrink-0 space-y-3 rounded-xl border p-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <TextField isRequired className="w-full sm:flex-1">
                    <Label>Наименование</Label>
                    <Input
                      fullWidth
                      autoFocus
                      value={newName}
                      placeholder="Например: Монитор RDW2401K"
                      onChange={(event) => setNewName(event.target.value)}
                    />
                  </TextField>

                  <Select
                    className="w-full sm:w-[220px]"
                    value={newCategoryId}
                    onChange={(next: Key | null) =>
                      setNewCategoryId(next ? String(next) : INVENTORY_NO_CATEGORY)}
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

                <p className="text-muted text-xs">
                  Наименование уникально без учёта регистра: «Монитор Dell» и «монитор dell» —
                  один вид.
                </p>

                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="tertiary"
                    isDisabled={isSaving}
                    onPress={() => setCreating(false)}
                  >
                    Отмена
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    isDisabled={newName.trim() === '' || isSaving}
                    onPress={() => void handleCreate()}
                  >
                    Создать и выбрать
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="border-border min-h-0 flex-1 overflow-y-auto rounded-xl border p-1">
              {nomenclatureOptionsLoading && nomenclatureOptions.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : nomenclatureOptions.length === 0 ? (
                <p className="text-muted px-2 py-4 text-sm">
                  {search.trim()
                    ? 'Ничего не найдено. Заводит виды главный администратор в разделе «Виды имущества».'
                    : 'Справочник пуст — заведите виды в разделе «Виды имущества».'}
                </p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {nomenclatureOptions.map((option) => {
                    const isSelected = selectedIds.has(String(option.id));
                    return (
                      <li key={option.id}>
                        <button
                          type="button"
                          className={cn(
                            'flex w-full cursor-pointer flex-col items-start rounded-lg px-2 py-1.5 text-left',
                            isSelected ? 'bg-accent/15' : 'hover:bg-default/20',
                          )}
                          onClick={() => toggle(option)}
                        >
                          <span
                            className={cn(
                              'text-sm',
                              isSelected ? 'text-accent font-medium' : 'text-foreground',
                            )}
                          >
                            {option.name}
                          </span>
                          <span className="text-muted text-xs">
                            {option.category?.name ?? 'без категории'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Modal.Body>

          <Modal.Footer className="flex shrink-0 flex-col items-stretch gap-3">
            <p className="text-muted text-xs">
              Выбрано ({draft.length}):{' '}
              <span className="text-foreground">{selectedLabels || 'ничего'}</span>
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="tertiary" onPress={() => onOpenChange(false)}>
                Отмена
              </Button>
              <Button
                variant="primary"
                isDisabled={draft.length === 0}
                onPress={() => {
                  onApply(draft);
                  onOpenChange(false);
                }}
              >
                Готово
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
