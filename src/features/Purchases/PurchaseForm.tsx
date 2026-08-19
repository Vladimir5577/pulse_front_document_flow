'use client';

import { ListUl, Plus, TrashBin, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Checkbox, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { getOversizedAttachmentFiles } from '@/components/Attachments/utils';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createPurchase,
  fetchPurchaseDetail,
  fetchPurchaseRoutePreview,
  fetchPurchaseSettings,
  transitionPurchase,
  updatePurchase,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import type { PurchaseChoice, PurchaseSavePayload } from '@/types/features/purchases';

import { formatPurchaseAmount } from './utils';

const NONE_OPTION = { value: '', label: '— Не выбрано —' };

/* Потолок быстрой заявки больше не константа: он живёт в настройках модуля и
   его правит отдел закупок. Зашитое здесь число разъезжалось с бэком — заявка
   проходила фронтовую проверку и уходила по другому маршруту. */

/** Селект по фиксированному списку опций (закон, способ) или справочнику. */
function ChoiceSelect({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  choices: readonly PurchaseChoice[];
  onChange: (next: string) => void;
}) {
  return (
    <Select
      className="w-full"
      value={value || null}
      onChange={(next: Key | null) => onChange(next ? String(next) : '')}
      aria-label={label}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox aria-label={label}>
          <ListBox.Item id={NONE_OPTION.value} textValue={NONE_OPTION.label}>
            {NONE_OPTION.label}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          {choices.map((choice) => (
            <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
              {choice.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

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
      const oversized = getOversizedAttachmentFiles(newFiles);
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
  /** id номенклатуры справочника — только у позиций, добавленных подбором; ручной ввод имени сбрасывает. */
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

  /* Потолок быстрой заявки — из настроек. Проверку всё равно дублирует
     сервер: спрятанная кнопка защитой не является. */
  const [fastMaxAmount, setFastMaxAmount] = useState<number | null>(null);
  /* Что за маршрут получится при этой кнопке. Считает бэк тем же строителем,
     что и подача, — правило живёт в одном месте. */
  const [routeSteps, setRouteSteps] = useState<string[] | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [technicalSpec, setTechnicalSpec] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<ItemDraft[]>([emptyItem()]);
  /* В быстром режиме подбор из категории сразу раскрыт — это основной способ ввода. */
  const [catalogOpen, setCatalogOpen] = useState(quick);
  /* Файлы до сохранения живут в памяти формы; грузятся после создания заявки. */
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);
  const [prefilled, setPrefilled] = useState(false);

  const categories = useAppSelector((state) => state.purchases.categories);
  const categoriesLoaded = useAppSelector((state) => state.purchases.categoriesLoaded);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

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
      setCategoryId(detail.category ? String(detail.category.id) : '');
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
            categoryItemId: item.categoryItemId ?? null,
          }))
          : [emptyItem()],
      );
      setPrefilled(true);
    }
  }, [detail, isEdit, purchaseId, prefilled]);

  /**
   * Выведенные из оборота категории не предлагаем — кроме той, что уже стоит
   * в редактируемой заявке: молча слететь при сохранении она не должна.
   */
  const categoryChoices = useMemo<PurchaseChoice[]>(
    () => categories
      .filter((category) => category.isActive || String(category.id) === categoryId)
      .map((category) => ({ value: String(category.id), label: category.name })),
    [categories, categoryId],
  );

  /**
   * Номенклатура выбранной категории — кнопки быстрого добавления позиций.
   * `available`, а не `isActive`: выключенная категория гасит свои позиции.
   */
  const catalogItems = useMemo(() => {
    const category = categories.find((c) => String(c.id) === categoryId);
    return category ? category.items.filter((item) => item.available) : [];
  }, [categories, categoryId]);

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

  /** Клик по номенклатуре: заполняем первую пустую строку, иначе добавляем новую. Сохраняем ссылку на справочник. */
  const addItemFromCatalog = useCallback((catalogItem: { id: number; name: string }) => {
    setItems((prev) => {
      const blankIndex = prev.findIndex((item) => item.name.trim() === '');
      const patch = { name: catalogItem.name, categoryItemId: catalogItem.id };
      return blankIndex === -1
        ? [...prev, { ...emptyItem(), ...patch }]
        : prev.map((item, index) => (index === blankIndex ? { ...item, ...patch } : item));
    });
  }, []);

  useEffect(() => {
    void dispatch(fetchPurchaseSettings())
      .then((settings) => setFastMaxAmount(settings.fastMaxAmount))
      .catch(() => {
        // apiFetch показывает toast; проверку потолка всё равно делает сервер
      });
  }, [dispatch]);

  // Превью маршрута. Дебаунс: сумма меняется на каждый символ в цене позиции.
  useEffect(() => {
    if (isEdit) {
      return;
    }
    const timer = setTimeout(() => {
      void dispatch(fetchPurchaseRoutePreview(quick ? 'FAST' : 'STANDARD', totalAmount))
        .then((preview) => setRouteSteps(preview.steps.map((step) => step.title)))
        .catch(() => setRouteSteps(null));
    }, 400);

    return () => clearTimeout(timer);
  }, [dispatch, isEdit, quick, totalAmount]);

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
      // Какой кнопкой создали. Только при создании: потом поле не меняется,
      // от него зависят набор полей формы и проверка потолка на сервере.
      ...(isEdit ? {} : { createdAs: (quick ? 'FAST' : 'STANDARD') as 'FAST' | 'STANDARD' }),
      title: title.trim(),
      description: description.trim() || null,
      technicalSpec: technicalSpec.trim() || null,
      categoryId: categoryId ? Number(categoryId) : null,
      dueDate: dueDate || null,
      items: filledItems.map((item) => ({
        name: item.name.trim(),
        description: item.description.trim() || null,
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        estimatedPrice: Number(item.estimatedPrice),
        categoryItemId: item.categoryItemId,
      })),
    };
  }, [categoryId, description, dueDate, isEdit, items, quick, technicalSpec, title]);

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
      if (submitAfterSave && routeSteps !== null && routeSteps.length === 0) {
        toast.error('Маршрут согласования не настроен — обратитесь к администратору');
        return;
      }
      if (submitAfterSave && quick && fastMaxAmount !== null && totalAmount > fastMaxAmount) {
        toast.error(`Быстрая заявка — до ${formatPurchaseAmount(fastMaxAmount)}. Оформите обычную заявку.`);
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
          toast.warning(`Не удалось загрузить файлов: ${filesFailed}. Прикрепите их в карточке заявки.`);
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
      fastMaxAmount,
      isEdit,
      purchaseId,
      quick,
      routeSteps,
      router,
      totalAmount,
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
          Назад
        </Button>
      </div>

      <h1 className="text-xl font-semibold">
        {isEdit
          ? `Редактирование заявки №${purchaseId}`
          : quick
            ? 'Быстрая заявка на закупку'
            : 'Новая заявка на закупку'}
      </h1>
      {quick && fastMaxAmount !== null ? (
        <p className="text-muted -mt-2 text-sm">
          Для закупок до {formatPurchaseAmount(fastMaxAmount)}. Крупнее — через обычную заявку.
        </p>
      ) : null}

      <Widget className="w-full">
        <Widget.Header className="py-3">
          <Widget.Title>Основное</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          <TextField>
            <Label>Название</Label>
            <Input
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

      <Widget className="w-full">
        <Widget.Header className="py-3">
          <Widget.Title>Позиции</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-3">
          {items.map((item, index) => (
            <div key={item.key} className="grid grid-cols-[1fr_90px_80px_130px_36px] items-end gap-2">
              <TextField>
                {index === 0 ? <Label>Наименование</Label> : null}
                <Input
                  value={item.name}
                  onChange={(event) => updateItem(item.key, { name: event.target.value, categoryItemId: null })}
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
              {/* Второй строкой той же сетки: отдел закупок ищет поставщика по
                  описанию, а не по одному наименованию. В быстрой заявке позиции
                  берут из справочника — там номенклатура уже описывает, что нужно. */}
              {!quick ? (
                <TextField className="col-span-full" aria-label={`Что именно нужно: «${item.name || 'позиция'}»`}>
                  <Input
                    value={item.description}
                    onChange={(event) => updateItem(item.key, { description: event.target.value })}
                    placeholder="Марка, характеристики, ссылка на аналог — необязательно"
                  />
                </TextField>
              ) : null}
            </div>
          ))}

          {/* Две точки входа рядом, там где список продолжают: из справочника или вручную. */}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={catalogOpen ? 'primary' : 'secondary'}
              onPress={() => setCatalogOpen((open) => !open)}
            >
              <ListUl className="size-4" /> Выбрать из категории
            </Button>
            <Button size="sm" variant="secondary" onPress={() => setItems((prev) => [...prev, emptyItem()])}>
              <Plus className="size-4" /> Добавить позицию
            </Button>
          </div>

          {catalogOpen ? (
            <div className="border-border bg-default/30 space-y-2 rounded-xl border p-3">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,260px)_1fr] sm:items-end">
                <ChoiceSelect
                  label="Категория"
                  value={categoryId}
                  choices={categoryChoices}
                  onChange={setCategoryId}
                />
                <p className="text-muted text-xs sm:pb-2">
                  {categoryId
                    ? 'Нажмите на наименование — оно добавится в позиции выше.'
                    : 'Выберите категорию, чтобы подставлять позиции из справочника.'}
                </p>
              </div>

              {/* ponytail: плоский список кнопок со скроллом; поиск добавить, если в категории станет >30 позиций */}
              {catalogItems.length > 0 ? (
                <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {catalogItems.map((catalogItem) => (
                    <Button
                      key={catalogItem.id}
                      size="sm"
                      variant="secondary"
                      onPress={() => addItemFromCatalog(catalogItem)}
                    >
                      {catalogItem.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={catalogItem.imageUrl}
                          alt=""
                          className="size-5 shrink-0 rounded object-cover"
                        />
                      ) : (
                        <Plus className="size-3.5" />
                      )}
                      {catalogItem.name}
                    </Button>
                  ))}
                </div>
              ) : categoryId ? (
                <p className="text-muted text-xs">
                  В этой категории пока нет номенклатуры — добавьте позиции вручную.
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="border-t pt-3 text-right text-sm">
            Итого: <span className="font-semibold">{formatPurchaseAmount(totalAmount)}</span>
            {quick && fastMaxAmount !== null && totalAmount > fastMaxAmount ? (
              <p className="text-danger mt-1 text-xs" role="alert">
                Сумма превышает {formatPurchaseAmount(fastMaxAmount)} — быстрая заявка недоступна, оформите обычную.
              </p>
            ) : null}
            {/* Показываем весь маршрут целиком: у обычной заявки к директору
                добавятся согласанты, которых он сам и назначит. */}
            {!isEdit && routeSteps !== null && routeSteps.length > 0 ? (
              <p className="text-muted mt-1 text-left text-xs" role="status">
                Маршрут согласования: {routeSteps.join(' → ')}
              </p>
            ) : null}
            {/* Пустой маршрут — его не собрали в админке. Умолчания в коде нет,
                поэтому подача заявки этого вида не пройдёт. */}
            {!isEdit && routeSteps !== null && routeSteps.length === 0 ? (
              <p className="text-danger mt-1 text-left text-xs" role="alert">
                Маршрут согласования для этого вида заявок не настроен — подать заявку
                не получится. Черновик сохранить можно, подача заработает, когда
                администратор соберёт маршрут.
              </p>
            ) : null}
          </div>
        </Widget.Content>
      </Widget>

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
