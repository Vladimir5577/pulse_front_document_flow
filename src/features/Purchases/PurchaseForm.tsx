'use client';

import { ArrowLeft, Plus, TrashBin, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Input, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createPurchase,
  fetchPurchaseDetail,
  fetchPurchaseRoutePreview,
  transitionPurchase,
  updatePurchase,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseSavePayload } from '@/types/features/purchases';

import { getOversizedPurchaseFiles } from './constants';
import { formatPurchaseAmount } from './utils';

/* Потолок быстрой заявки больше не константа: он живёт в настройках модуля и
   его правит отдел закупок. Зашитое здесь число разъезжалось с бэком — заявка
   проходила фронтовую проверку и уходила по другому маршруту. */

/** Файл, выбранный до сохранения заявки: грузится после создания, когда появится id. */
interface AttachmentDraft {
  file: File;
  type: string;
}

/** Дропзона с фиксированным типом файла — стоит под соответствующим полем (ТЗ и прочее). */
function PurchaseFileZone({
  label,
  files,
  onAdd,
  onRemove,
  disabled,
}: {
  label: string;
  files: File[];
  onAdd: (files: File[]) => void;
  onRemove: (file: File) => void;
  disabled?: boolean;
}) {
  const handleAdd = useCallback(
    (newFiles: File[]) => {
      if (newFiles.length === 0) {
        return;
      }
      const oversized = getOversizedPurchaseFiles(newFiles);
      if (oversized.length > 0) {
        const names = oversized.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', {
          description: `${names} больше 10 МБ. Загрузка отменена.`,
        });
        return;
      }
      onAdd(newFiles);
    },
    [onAdd],
  );

  return (
    <div className="flex w-full flex-col gap-1.5">
      <span className="text-muted text-xs font-medium">{label}</span>
      {files.length > 0 ? (
        <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
          {files.map((file) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
            >
              <span className="text-foreground min-w-0 truncate text-sm">{file.name}</span>
              <Button
                isIconOnly
                aria-label={`Удалить файл ${file.name}`}
                isDisabled={disabled}
                size="sm"
                variant="ghost"
                onPress={() => onRemove(file)}
              >
                <Xmark className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <AttachmentAddZone disabled={disabled} onAttachmentAdd={handleAdd} />
    </div>
  );
}

interface PurchaseFormProps {
  /** Без id — создание новой заявки. */
  purchaseId?: number;
  /** Быстрая заявка: только название, позиции и обоснование. */
  quick?: boolean;
}

interface ItemDraft {
  key: number;
  name: string;
  /** Что именно нужно: марка, характеристики, ссылка на аналог — по этому отдел закупок ищет. */
  description: string;
  quantity: string;
  unit: string;
  estimatedPrice: string;
  /**
   * Привязка к номенклатуре справочника. Ставит отдел закупок при
   * классификации; форма автора обязана вернуть её как есть, иначе правка
   * названия соседней позиции стирала привязку у всех (FE-21). При смене
   * названия самой позиции сбрасывается: привязка была к прежнему товару.
   */
  categoryItemId: number | null;
}

let itemKeySeq = 1;

const emptyItem = (): ItemDraft => ({
  key: itemKeySeq++,
  name: '',
  description: '',
  quantity: '1',
  unit: 'шт',
  estimatedPrice: '',
  categoryItemId: null,
});

export function PurchaseForm({ purchaseId, quick = false }: PurchaseFormProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailLoading, saveLoading } = useAppSelector((state) => state.purchases);

  const isEdit = purchaseId !== undefined;

  /* Что за маршрут получится при этой кнопке. Считает бэк тем же строителем,
     что и подача, — правило живёт в одном месте. */
  const [routeStages, setRouteStages] = useState<string[] | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [technicalSpec, setTechnicalSpec] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<ItemDraft[]>([emptyItem()]);
  /* Файлы до сохранения живут в памяти формы; грузятся после создания заявки. */
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);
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
      setTechnicalSpec(detail.technicalSpec ?? '');
      setDueDate(detail.dueDate ?? '');
      setItems(
        detail.items.length > 0
          ? detail.items.map((item) => ({
            key: itemKeySeq++,
            name: item.name,
            description: item.description ?? '',
            quantity: String(Number(item.quantity)),
            unit: item.unit,
            estimatedPrice: String(Number(item.estimatedPrice)),
            categoryItemId: item.categoryItemId,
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

  /* Превью маршрута: этапы маршрута по умолчанию для этого вида заявки. От суммы
     не зависит — маршрут выбирается по виду заявки, поэтому дебаунса по цене
     позиций здесь нет. */
  useEffect(() => {
    if (isEdit) {
      return;
    }
    void dispatch(fetchPurchaseRoutePreview(quick ? 'FAST' : 'STANDARD'))
      .then((preview) => setRouteStages(preview.stages.map((stage) => stage.title)))
      .catch(() => setRouteStages(null));
  }, [dispatch, isEdit, quick]);

  const buildPayload = useCallback((): PurchaseSavePayload | null => {
    if (!title.trim()) {
      toast.error('Укажите название заявки');
      return null;
    }

    for (const [index, item] of items.entries()) {
      if (!item.name.trim()) {
        toast.error(`Укажите наименование позиции ${index + 1}`);
        return null;
      }
      const quantity = Number(item.quantity);
      const price = Number(item.estimatedPrice);
      if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price < 0) {
        toast.error(`Проверьте позицию «${item.name}»: количество и цену`);
        return null;
      }
    }

    return {
      // Какой кнопкой создали. Только при создании: потом поле не меняется,
      // от него зависят набор полей формы и маршрут по умолчанию.
      ...(isEdit ? {} : { createdAs: (quick ? 'FAST' : 'STANDARD') as 'FAST' | 'STANDARD' }),
      title: title.trim(),
      description: description.trim() || null,
      technicalSpec: technicalSpec.trim() || null,
      dueDate: dueDate || null,
      items: items.map((item) => ({
        name: item.name.trim(),
        description: item.description.trim() || null,
        quantity: Number(item.quantity),
        unit: item.unit.trim() || 'шт',
        estimatedPrice: Number(item.estimatedPrice),
        categoryItemId: item.categoryItemId,
      })),
    };
  }, [description, dueDate, isEdit, items, quick, technicalSpec, title]);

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
      // Маршрут не настроен: сервер подачу не пропустит, и заполненную форму
      // лучше не терять на ошибке в самом конце.
      if (submitAfterSave && routeStages !== null && routeStages.length === 0) {
        toast.error('Маршрут согласования не настроен — обратитесь к администратору');
        return;
      }
      if (submitAfterSave && !confirmed) {
        toast.error('Подтвердите заявку перед подачей');
        return;
      }

      try {
        const saved = isEdit && purchaseId
          ? await dispatch(updatePurchase(purchaseId, payload))
          : await dispatch(createPurchase(payload));

        /* Файлы грузим после создания: до него у заявки нет id, а эндпоинт
           загрузки его требует. */
        let filesFailed = 0;
        for (const attachment of attachments) {
          try {
            await dispatch(uploadPurchaseFile(saved.id, attachment.file, attachment.type || undefined));
          } catch {
            filesFailed += 1;
          }
        }
        if (filesFailed > 0) {
          // Подавать без вложений нельзя: файлы — часть заявки, на маршруте их
          // уже ждут. Заявка остаётся черновиком, подать её можно из карточки (FE-20).
          toast.warning(
            `Не удалось загрузить файлов: ${filesFailed}. Прикрепите их в карточке заявки${
              submitAfterSave ? ' и подайте её оттуда' : ''
            }.`,
          );
          router.push(`/purchases/${saved.id}`);
          return;
        }

        if (submitAfterSave) {
          await dispatch(transitionPurchase(saved.id, 'submit'));
          toast.success('Заявка отправлена в отдел закупок');
        } else {
          toast.success(isEdit ? 'Заявка сохранена' : 'Черновик создан');
        }

        router.push(`/purchases/${saved.id}`);
      } catch {
        // apiFetch показывает toast
      }
    },
    [
      attachments,
      buildPayload,
      confirmed,
      dispatch,
      isEdit,
      purchaseId,
      routeStages,
      router,
    ],
  );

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
          <ArrowLeft className="size-4" /> Назад
        </Button>
      </div>

      <h1 className="text-xl font-semibold">
        {isEdit
          ? `Редактирование заявки №${purchaseId}`
          : quick
            ? 'Быстрая заявка на закупку'
            : 'Новая заявка на закупку'}
      </h1>

      <Widget className="w-full">
        <Widget.Header className="py-3">
          <Widget.Title>Основное</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          <TextField>
            <Label>Название</Label>
            <Input
              maxLength={255}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Например: Ноутбуки для ИТ-отдела"
            />
          </TextField>

          {!quick ? (
            <>
              <TextField>
                <Label>Описание</Label>
                <TextArea
                  rows={3}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Что нужно закупить и зачем"
                />
              </TextField>

              <TextField>
                <Label>Желаемый срок поставки</Label>
                <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
              </TextField>

              <div className="space-y-1.5">
                <TextField>
                  <Label>Техническое задание</Label>
                  <TextArea
                    rows={4}
                    value={technicalSpec}
                    onChange={(event) => setTechnicalSpec(event.target.value)}
                    placeholder="Требования к закупаемому: характеристики, объёмы, условия — текстом или файлом ниже."
                  />
                </TextField>
                {!isEdit ? (
                  <PurchaseFileZone
                    label="Файлы для технического задания"
                    files={attachments.filter((a) => a.type === 'TECHNICAL_SPEC').map((a) => a.file)}
                    onAdd={(files) => setAttachments((prev) => [
                      ...prev,
                      ...files.map((file) => ({ file, type: 'TECHNICAL_SPEC' })),
                    ])}
                    onRemove={(file) => setAttachments((prev) => prev.filter((a) => a.file !== file))}
                    disabled={saveLoading}
                  />
                ) : null}
              </div>
            </>
          ) : null}

        </Widget.Content>
      </Widget>

      {items.map((item, index) => (
        <Widget key={item.key} className="w-full">
          <Widget.Header className="py-3">
            <Widget.Title>Позиция {index + 1}</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-3">
            <div className="grid grid-cols-[1fr_90px_130px] items-end gap-2">
              <TextField>
                <Label>Наименование</Label>
                <Input
                  maxLength={255}
                  value={item.name}
                  onChange={(event) =>
                    updateItem(item.key, {
                      name: event.target.value,
                      categoryItemId:
                        event.target.value === item.name ? item.categoryItemId : null,
                    })}
                  placeholder="Наименование"
                />
              </TextField>
              <TextField>
                <Label>Кол-во</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={item.quantity}
                  onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                />
              </TextField>
              <TextField>
                <Label>Цена за ед., ₽</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={item.estimatedPrice}
                  onChange={(event) => updateItem(item.key, { estimatedPrice: event.target.value })}
                  placeholder="0"
                />
              </TextField>
            </div>
            {!quick ? (
              <TextField>
                <Label>Описание</Label>
                <TextArea
                  rows={2}
                  value={item.description}
                  onChange={(event) => updateItem(item.key, { description: event.target.value })}
                  placeholder="Марка, характеристики, ссылка на аналог — необязательно"
                />
              </TextField>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              {items.length > 1 ? (
                <Button size="sm" variant="danger-soft" onPress={() => removeItem(item.key)}>
                  <TrashBin className="size-4" /> Удалить позицию
                </Button>
              ) : null}
              {index === items.length - 1 ? (
                <Button size="sm" variant="secondary" onPress={() => setItems((prev) => [...prev, emptyItem()])}>
                  <Plus className="size-4" /> Добавить позицию
                </Button>
              ) : null}
            </div>
          </Widget.Content>
        </Widget>
      ))}

      <div className="px-1 text-right text-sm">
        Итого: <span className="font-semibold">{formatPurchaseAmount(totalAmount)}</span>
        {/* Показываем весь маршрут целиком: у обычной заявки к директору
            добавятся согласанты, которых он сам и назначит. */}
        {!isEdit && routeStages !== null && routeStages.length > 0 ? (
          <p className="text-muted mt-1 text-left text-xs" role="status">
            Маршрут согласования: {routeStages.join(' → ')}
          </p>
        ) : null}
        {/* Пустой маршрут — его не собрали в админке. Умолчания в коде нет,
            поэтому подача заявки этого вида не пройдёт. */}
        {!isEdit && routeStages !== null && routeStages.length === 0 ? (
          <p className="text-danger mt-1 text-left text-xs" role="alert">
            Маршрут согласования для этого вида заявок не настроен — подать заявку
            не получится. Черновик сохранить можно, подача заработает, когда
            администратор соберёт маршрут.
          </p>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm">
        <Checkbox
          aria-label="Подтверждение заявки"
          isSelected={confirmed}
          onChange={setConfirmed}
        >
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
          </Checkbox.Content>
        </Checkbox>
        <span>
          Подтверждаю: закупка необходима, сведения в заявке достоверны
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" isPending={saveLoading} onPress={() => void handleSave(false)}>
          {isEdit ? 'Сохранить' : 'Сохранить черновик'}
        </Button>
        <Button variant="primary" isPending={saveLoading} onPress={() => void handleSave(true)}>
          {isEdit ? 'Сохранить и подать' : 'Создать и подать в отдел закупок'}
        </Button>
      </div>
    </div>
  );
}
