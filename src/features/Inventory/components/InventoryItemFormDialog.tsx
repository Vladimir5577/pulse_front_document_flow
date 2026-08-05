'use client';

import type { Key } from '@heroui/react';
import {
  Input,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
} from '@heroui/react';
import { useCallback, useEffect, useId, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchInventoryList, saveInventoryItem } from '@/redux/inventory/inventoryThunk';
import type { InventoryItem, InventoryItemPayload } from '@/types/features/inventory';

import { INVENTORY_NO_CATEGORY, INVENTORY_STATUS_CHOICES } from '../constants';
import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { InventoryPickerField } from './InventoryPickerField';
import { InventorySheet } from './InventorySheet';
import { InventoryUpdPickerModal } from './InventoryUpdPickerModal';

type InventoryItemFormDialogProps = {
  isOpen: boolean;
  /** null — создание новой позиции. */
  item: InventoryItem | null;
  onOpenChange: (open: boolean) => void;
};

type FormState = {
  organizationId: string;
  categoryId: string;
  /** Документ поступления; пусто — позиция заводится без него. */
  updId: string;
  /** Подпись выбранного документа: список УПД в форме не держим, только выбор. */
  updLabel: string | null;
  name: string;
  inventoryNumber: string;
  serialNumber: string;
  status: string;
  price: string;
  purchasedAt: string;
  description: string;
};

const EMPTY_FORM: FormState = {
  organizationId: '',
  categoryId: INVENTORY_NO_CATEGORY,
  updId: '',
  updLabel: null,
  name: '',
  inventoryNumber: '',
  serialNumber: '',
  status: 'in_stock',
  price: '',
  purchasedAt: '',
  description: '',
};

export function InventoryItemFormDialog({
  isOpen,
  item,
  onOpenChange,
}: InventoryItemFormDialogProps) {
  const dispatch = useAppDispatch();
  const formId = useId();
  const { categories, saveLoading } = useAppSelector((state) => state.inventory);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [organizationLabel, setOrganizationLabel] = useState<string | null>(null);
  const [isUpdPickerOpen, setUpdPickerOpen] = useState(false);

  const isEdit = item !== null;

  useEffect(() => {
    if (!isOpen) return;

    setForm(
      item
        ? {
          organizationId: String(item.organization.id),
          categoryId: item.category ? String(item.category.id) : INVENTORY_NO_CATEGORY,
          updId: item.upd ? String(item.upd.id) : '',
          updLabel: item.upd?.label ?? null,
          name: item.name,
          inventoryNumber: item.inventoryNumber ?? '',
          serialNumber: item.serialNumber ?? '',
          status: item.status,
          price: item.price ?? '',
          purchasedAt: item.purchasedAt ?? '',
          description: item.description ?? '',
        }
        : EMPTY_FORM,
    );
    setOrganizationLabel(
      item ? (item.organization.path ?? item.organization.name) : null,
    );
  }, [isOpen, item]);

  const activeCategories = categories.filter(
    (category) => category.isActive || String(category.id) === form.categoryId,
  );

  // Цену проверяем до отправки: Number('12a') даёт NaN, а JSON.stringify превращает
  // его в null — опечатка молча стирала бы уже введённую цену, и бэкенд об этом
  // даже не узнал бы (получил бы честный null вместо мусора).
  const priceInput = form.price.trim().replace(',', '.');
  const isPriceValid = priceInput === '' || Number.isFinite(Number(priceInput));

  const canSubmit =
    form.name.trim().length > 0
    && (isEdit || form.organizationId !== '')
    && isPriceValid
    && !saveLoading;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    // При правке уходят только поля карточки: организация, категория и статус
    // меняются отдельными операциями — у них другие права и своя запись в истории.
    const payload: InventoryItemPayload = {
      name: form.name.trim(),
      inventoryNumber: form.inventoryNumber.trim() || null,
      serialNumber: form.serialNumber.trim() || null,
      description: form.description.trim() || null,
      price: priceInput === '' ? null : Number(priceInput),
      purchasedAt: form.purchasedAt || null,
    };

    if (!isEdit) {
      payload.organizationId = Number(form.organizationId);
      payload.categoryId =
        form.categoryId === INVENTORY_NO_CATEGORY ? null : Number(form.categoryId);
      payload.updId = form.updId ? Number(form.updId) : null;
      payload.status = form.status as InventoryItemPayload['status'];
    }

    try {
      await dispatch(saveInventoryItem(item?.id ?? null, payload));
      toast.success(isEdit ? 'Карточка сохранена' : 'Позиция добавлена');
      onOpenChange(false);
      if (!isEdit) {
        void dispatch(fetchInventoryList());
      }
    } catch {
      // apiFetch уже показал тост с причиной отказа
    }
  }, [canSubmit, dispatch, form, isEdit, item, onOpenChange, priceInput]);

  return (
    <>
      <InventorySheet
        isOpen={isOpen}
        title={isEdit ? 'Изменение карточки' : 'Новая позиция'}
        hint={isEdit
          ? 'Организация, категория и статус меняются отдельными операциями во вкладке «Операции».'
          : undefined}
        canSubmit={canSubmit}
        isSubmitting={saveLoading}
        contentClassName="h-full w-screen max-w-none lg:w-[52vw] lg:max-w-[760px]"
        onOpenChange={onOpenChange}
        onSubmit={() => void handleSubmit()}
      >
        <form
          id={formId}
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
        >
          {!isEdit ? (
            <>
              <InventoryPickerField
                label="Организация *"
                value={form.organizationId ? organizationLabel : null}
                placeholder="Организация не выбрана"
                hint="Позиция будет числиться за этой организацией"
                onOpen={() => setOrgPickerOpen(true)}
              />

              <Select
                className="w-full"
                value={form.categoryId}
                onChange={(next: Key | null) =>
                  setForm((prev) => ({
                    ...prev,
                    categoryId: next ? String(next) : INVENTORY_NO_CATEGORY,
                  }))}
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

              <InventoryPickerField
                className="sm:col-span-2"
                label="Документ поступления"
                value={form.updLabel}
                placeholder="Без документа"
                hint="По какому УПД приехала позиция. Можно оставить пустым — старое имущество приехало без документа"
                onOpen={() => setUpdPickerOpen(true)}
              />
            </>
          ) : null}

          <TextField isRequired className="w-full sm:col-span-2">
            <Label>Наименование *</Label>
            <Input
              fullWidth
              value={form.name}
              placeholder="Например: Принтер HP LaserJet 1320"
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            />
          </TextField>

          <TextField className="w-full">
            <Label>Инвентарный номер</Label>
            <Input
              fullWidth
              value={form.inventoryNumber}
              placeholder="Можно не заполнять"
              onChange={(event) =>
                setForm((prev) => ({ ...prev, inventoryNumber: event.target.value }))}
            />
          </TextField>

          <TextField className="w-full">
            <Label>Серийный номер</Label>
            <Input
              fullWidth
              value={form.serialNumber}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, serialNumber: event.target.value }))}
            />
          </TextField>

          {!isEdit ? (
            <Select
              className="w-full"
              value={form.status}
              onChange={(next: Key | null) =>
                setForm((prev) => ({ ...prev, status: next ? String(next) : 'in_stock' }))}
              aria-label="Статус"
            >
              <Label>Статус</Label>
              <Select.Trigger>
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox>
                  {INVENTORY_STATUS_CHOICES.map((choice) => (
                    <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                      {choice.label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          ) : null}

          <TextField className="w-full" isInvalid={!isPriceValid}>
            <Label>Цена, ₽</Label>
            <Input
              fullWidth
              inputMode="decimal"
              value={form.price}
              placeholder="Оставьте пустым, если неизвестна"
              onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
            />
            {!isPriceValid ? (
              <p className="text-danger mt-1 text-xs" role="alert">
                Цена должна быть числом
              </p>
            ) : null}
          </TextField>

          <TextField className="w-full">
            <Label>Дата приобретения</Label>
            <Input
              fullWidth
              type="date"
              value={form.purchasedAt}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, purchasedAt: event.target.value }))}
            />
          </TextField>

          <TextField className="w-full sm:col-span-2">
            <Label>Описание</Label>
            <TextArea
              value={form.description}
              rows={3}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </TextField>
        </form>
      </InventorySheet>

      <OrganizationAssignDialog
        title="Организация позиции"
        isOpen={isOrgPickerOpen}
        onAssign={(org) => {
          if (!org) return;
          setOrganizationLabel(org.path);
          setForm((prev) => ({ ...prev, organizationId: String(org.id) }));
        }}
        onOpenChange={setOrgPickerOpen}
      />

      <InventoryUpdPickerModal
        isOpen={isUpdPickerOpen}
        value={form.updId}
        onApply={(updId, upd) =>
          setForm((prev) => ({ ...prev, updId, updLabel: upd?.label ?? null }))}
        onOpenChange={setUpdPickerOpen}
      />
    </>
  );
}
