'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createPurchase,
  fetchPurchaseDetail,
  transitionPurchase,
  updatePurchase,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseSavePayload } from '@/types/features/purchases';

import { formatPurchaseAmount } from './utils';

interface PurchaseFormProps {
  /** Без id — создание новой заявки. */
  purchaseId?: number;
}

interface ItemDraft {
  key: number;
  name: string;
  quantity: string;
  unit: string;
  estimatedPrice: string;
}

let itemKeySeq = 1;

const emptyItem = (): ItemDraft => ({
  key: itemKeySeq++,
  name: '',
  quantity: '1',
  unit: 'шт',
  estimatedPrice: '',
});

export function PurchaseForm({ purchaseId }: PurchaseFormProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, saveLoading } = useAppSelector((state) => state.purchases);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreate = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const isEdit = purchaseId !== undefined;

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<ItemDraft[]>([emptyItem()]);
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (isEdit && purchaseId) {
      void dispatch(fetchPurchaseDetail(purchaseId));
    }
  }, [dispatch, isEdit, purchaseId]);

  useEffect(() => {
    if (isEdit && detail && detail.id === purchaseId && !prefilled) {
      setTitle(detail.title);
      setDescription(detail.description ?? '');
      setDueDate(detail.dueDate ?? '');
      setItems(
        detail.items.length > 0
          ? detail.items.map((item) => ({
            key: itemKeySeq++,
            name: item.name,
            quantity: String(Number(item.quantity)),
            unit: item.unit,
            estimatedPrice: String(Number(item.estimatedPrice)),
          }))
          : [emptyItem()],
      );
      setPrefilled(true);
    }
  }, [detail, isEdit, purchaseId, prefilled]);

  const totalAmount = useMemo(
    () =>
      items.reduce((sum, item) => {
        const quantity = Number(item.quantity);
        const price = Number(item.estimatedPrice);
        if (Number.isFinite(quantity) && Number.isFinite(price)) {
          return sum + quantity * price;
        }
        return sum;
      }, 0),
    [items],
  );

  const updateItem = useCallback((key: number, patch: Partial<ItemDraft>) => {
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const removeItem = useCallback((key: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== key) : prev));
  }, []);

  const buildPayload = useCallback((): PurchaseSavePayload | null => {
    if (!title.trim()) {
      toast.error('Укажите название заявки');
      return null;
    }

    const filledItems = items.filter((item) => item.name.trim() !== '');
    for (const item of filledItems) {
      const quantity = Number(item.quantity);
      const price = Number(item.estimatedPrice);
      if (!item.unit.trim() || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price < 0) {
        toast.error(`Проверьте позицию «${item.name}»: количество, единицу и цену`);
        return null;
      }
    }

    return {
      title: title.trim(),
      description: description.trim() || null,
      dueDate: dueDate || null,
      items: filledItems.map((item) => ({
        name: item.name.trim(),
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        estimatedPrice: Number(item.estimatedPrice),
      })),
    };
  }, [description, dueDate, items, title]);

  const handleSave = useCallback(
    async (submitAfterSave: boolean) => {
      const payload = buildPayload();
      if (!payload) {
        return;
      }
      if (submitAfterSave && payload.items.length === 0) {
        toast.error('Добавьте хотя бы одну позицию перед подачей');
        return;
      }

      try {
        const saved = isEdit && purchaseId
          ? await dispatch(updatePurchase(purchaseId, payload))
          : await dispatch(createPurchase(payload));

        if (submitAfterSave) {
          await dispatch(transitionPurchase(saved.id, 'submit'));
          toast.success('Заявка отправлена на согласование');
        } else {
          toast.success(isEdit ? 'Заявка сохранена' : 'Черновик создан');
        }

        router.push(`/purchases/${saved.id}`);
      } catch {
        // apiFetch показывает toast
      }
    },
    [buildPayload, dispatch, isEdit, purchaseId, router],
  );

  if (!canCreate) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для создания заявок на закупку.
      </div>
    );
  }

  if (isEdit && detailLoading && (!detail || detail.id !== purchaseId)) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (isEdit && detail && detail.id === purchaseId && !detail.actions.canEdit) {
    return (
      <div className="p-4 text-sm text-danger">
        Заявку в текущем статусе редактировать нельзя.
      </div>
    );
  }

  return (
    <div className="space-y-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary"
          onPress={() => router.push(isEdit ? `/purchases/${purchaseId}` : '/purchases')}>
          Назад
        </Button>
      </div>

      <h1 className="text-xl font-semibold">
        {isEdit ? `Редактирование заявки №${purchaseId}` : 'Новая заявка на закупку'}
      </h1>

      <Widget className="w-full">
        <Widget.Content className="space-y-4 py-5">
          <div className="grid gap-4 md:grid-cols-2">
            <TextField className="md:col-span-2">
              <Label>Название</Label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Например: Ноутбуки для ИТ-отдела"
              />
            </TextField>

            <TextField className="md:col-span-2">
              <Label>Описание</Label>
              <TextArea
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Обоснование и детали закупки"
              />
            </TextField>

            <TextField>
              <Label>Желаемый срок поставки</Label>
              <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </TextField>
          </div>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Позиции</Widget.Title>
          <Button size="sm" variant="secondary" onPress={() => setItems((prev) => [...prev, emptyItem()])}>
            <Plus className="size-4" /> Добавить позицию
          </Button>
        </Widget.Header>
        <Widget.Content className="space-y-3">
          {items.map((item, index) => (
            <div key={item.key} className="grid grid-cols-[1fr_90px_80px_130px_36px] items-end gap-2">
              <TextField>
                {index === 0 ? <Label>Наименование</Label> : null}
                <Input
                  value={item.name}
                  onChange={(event) => updateItem(item.key, { name: event.target.value })}
                  placeholder="Наименование"
                />
              </TextField>
              <TextField>
                {index === 0 ? <Label>Кол-во</Label> : null}
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={item.quantity}
                  onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                />
              </TextField>
              <TextField>
                {index === 0 ? <Label>Ед.</Label> : null}
                <Input
                  value={item.unit}
                  onChange={(event) => updateItem(item.key, { unit: event.target.value })}
                  placeholder="шт"
                />
              </TextField>
              <TextField>
                {index === 0 ? <Label>Цена за ед., ₽</Label> : null}
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={item.estimatedPrice}
                  onChange={(event) => updateItem(item.key, { estimatedPrice: event.target.value })}
                  placeholder="0"
                />
              </TextField>
              <button
                type="button"
                aria-label="Удалить позицию"
                className="text-muted hover:text-danger mb-2"
                onClick={() => removeItem(item.key)}
              >
                <TrashBin className="size-4" />
              </button>
            </div>
          ))}

          <div className="border-t pt-3 text-right text-sm">
            Итого: <span className="font-semibold">{formatPurchaseAmount(totalAmount)}</span>
          </div>
        </Widget.Content>
      </Widget>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" isPending={saveLoading} onPress={() => void handleSave(false)}>
          {isEdit ? 'Сохранить' : 'Сохранить черновик'}
        </Button>
        <Button variant="primary" isPending={saveLoading} onPress={() => void handleSave(true)}>
          {isEdit ? 'Сохранить и подать' : 'Создать и подать на согласование'}
        </Button>
      </div>
    </div>
  );
}
