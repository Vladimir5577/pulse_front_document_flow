'use client';

import { ChevronDown } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import {
  Disclosure,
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

import { INVENTORY_STATUS_CHOICES, MAX_ITEM_QUANTITY } from '../../constants';
import { formatUserFull } from '../../utils';
import { OrganizationAssignDialog } from '@/features/Organizations/modals/OrganizationAssignDialog';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import {
  InventoryNomenclatureMultiPickerModal,
  type InventoryNomenclatureDraft,
} from './InventoryNomenclatureMultiPickerModal';
import { InventoryPickerField } from '../../components/InventoryPickerField';
import { InventorySheet } from '../../components/InventorySheet';
import { InventoryUpdPickerModal } from '../InventoryUpdPickerModal';

/** Классы плашки — те же, что у сворачиваемых блоков в форме создания документа. */
const EXTRA_PANEL_CLASS = 'border-border bg-default/30 overflow-hidden rounded-xl border sm:col-span-2';
const EXTRA_SURFACE_CLASS =
  '[&_[data-slot=disclosure-content]]:!bg-default/30 [&_[data-slot=disclosure-body]]:!bg-default/30';
const EXTRA_TRIGGER_CLASS =
  'bg-default/70 flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-3 text-left';

type InventoryItemFormDialogProps = {
  isOpen: boolean;
  /** null — создание новой позиции. */
  item: InventoryItem | null;
  onOpenChange: (open: boolean) => void;
};

type FormState = {
  organizationId: string;
  /** Выбранные виды: один или несколько, пикер на создании multiple. */
  nomenclatures: InventoryNomenclatureDraft[];
  /** Владелец; пусто — позиция заводится на склад. */
  userId: string;
  /** ФИО выбранного владельца: список сотрудников в форме не держим, только выбор. */
  userLabel: string | null;
  /** Документ поступления; пусто — позиция заводится без него. */
  updId: string;
  /** Подпись выбранного документа: список УПД в форме не держим, только выбор. */
  updLabel: string | null;
  /** Сколько штук завести за раз. Строкой, потому что поле ввода. */
  quantity: string;
  inventoryNumber: string;
  serialNumber: string;
  status: string;
  price: string;
  purchasedAt: string;
  description: string;
};

const EMPTY_FORM: FormState = {
  organizationId: '',
  nomenclatures: [],
  userId: '',
  userLabel: null,
  updId: '',
  updLabel: null,
  quantity: '1',
  inventoryNumber: '',
  serialNumber: '',
  /** Заводят обычно то, что сразу идёт в работу; на склад статус меняют осознанно. */
  status: 'in_use',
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
  // Справочник целиком форме больше не нужен: вид выбирается пикером с поиском
  // на сервере, а не селектом по загруженному списку.
  const { saveLoading } = useAppSelector((state) => state.inventory);

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isOrgPickerOpen, setOrgPickerOpen] = useState(false);
  const [organizationLabel, setOrganizationLabel] = useState<string | null>(null);
  const [isNomenclaturePickerOpen, setNomenclaturePickerOpen] = useState(false);
  const [isUserPickerOpen, setUserPickerOpen] = useState(false);
  const [isUpdPickerOpen, setUpdPickerOpen] = useState(false);
  const [isSubmitting, setSubmitting] = useState(false);

  const isEdit = item !== null;

  useEffect(() => {
    if (!isOpen) return;

    setForm(
      item
        ? {
          organizationId: item.organization ? String(item.organization.id) : '',
          nomenclatures: [{ id: String(item.nomenclature.id), label: item.nomenclature.name }],
          userId: item.assignedTo ? String(item.assignedTo.id) : '',
          userLabel: item.assignedTo ? formatUserFull(item.assignedTo) : null,
          updId: item.upd ? String(item.upd.id) : '',
          updLabel: item.upd?.label ?? null,
          quantity: '1',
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
      item?.organization ? (item.organization.path ?? item.organization.name) : null,
    );
  }, [isOpen, item]);

  // Цену проверяем до отправки: Number('12a') даёт NaN, а JSON.stringify превращает
  // его в null — опечатка молча стирала бы уже введённую цену, и бэкенд об этом
  // даже не узнал бы (получил бы честный null вместо мусора).
  const priceInput = form.price.trim().replace(',', '.');
  const isPriceValid = priceInput === '' || Number.isFinite(Number(priceInput));

  // Потолок 100 совпадает с бэкендом: там та же проверка, здесь — чтобы человек
  // увидел отказ до отправки, а не после.
  const quantity = Number(form.quantity);
  const isQuantityValid =
    Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_ITEM_QUANTITY;
  const isBatch = isQuantityValid && quantity > 1;
  const isMultiKind = form.nomenclatures.length > 1;
  const hideItemNumbers = isBatch || isMultiKind;

  // При правке вид не трогаем — он меняется отдельной операцией, поэтому и в
  // условии его нет: пустым он бывает только в форме создания. Организация
  // необязательна, её пустоту разбирает бэкенд.
  const canSubmit =
    (isEdit || (form.nomenclatures.length > 0 && (isMultiKind || isQuantityValid)))
    && isPriceValid
    && !saveLoading
    && !isSubmitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    // При правке уходят только поля карточки: организация, вид имущества и статус
    // меняются отдельными операциями — у них другие права и своя запись в истории.
    const payload: InventoryItemPayload = {
      // У пачки номер и серийник не шлём вовсе: они у каждой штуки свои, и один
      // на десять карточек упёрся бы в уникальный индекс на второй же.
      inventoryNumber: hideItemNumbers ? null : form.inventoryNumber.trim() || null,
      serialNumber: hideItemNumbers ? null : form.serialNumber.trim() || null,
      description: form.description.trim() || null,
      price: priceInput === '' ? null : Number(priceInput),
      purchasedAt: form.purchasedAt || null,
    };

    if (isEdit) {
      try {
        await dispatch(saveInventoryItem(item.id, payload));
        toast.success('Карточка сохранена');
        onOpenChange(false);
      } catch {
        // apiFetch уже показал тост с причиной отказа
      }
      return;
    }

    // Организацию не шлём вовсе, если не выбрана: Number('') это 0, а нулём
    // бэкенд отличить «не указали» от «указали неверно» уже не сможет.
    if (form.organizationId) {
      payload.organizationId = Number(form.organizationId);
    }
    payload.userId = form.userId ? Number(form.userId) : null;
    payload.updId = form.updId ? Number(form.updId) : null;
    payload.status = form.status as InventoryItemPayload['status'];
    payload.quantity = isMultiKind ? 1 : quantity;

    const kinds = form.nomenclatures;
    setSubmitting(true);
    let created = 0;
    try {
      for (const kind of kinds) {
        await dispatch(saveInventoryItem(null, {
          ...payload,
          nomenclatureId: Number(kind.id),
        }));
        created += 1;
      }
      toast.success(
        kinds.length > 1 || isBatch
          ? `Добавлено позиций: ${isMultiKind ? kinds.length : quantity}`
          : 'Позиция добавлена',
      );
      onOpenChange(false);
      void dispatch(fetchInventoryList());
    } catch {
      if (created > 0) {
        toast.success(`Создано ${created} из ${kinds.length}`);
        setForm((prev) => ({
          ...prev,
          nomenclatures: prev.nomenclatures.slice(created),
          quantity: String(payload.quantity),
        }));
        void dispatch(fetchInventoryList());
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    dispatch,
    form,
    hideItemNumbers,
    isBatch,
    isEdit,
    isMultiKind,
    item,
    onOpenChange,
    priceInput,
    quantity,
  ]);

  // У пачки номера скрыты, а не заблокированы: заполненное, но игнорируемое
  // поле выглядит как потеря данных.
  const inventoryNumberField = !hideItemNumbers ? (
    <TextField className="w-full sm:col-span-2">
      <Label>Инвентарный номер</Label>
      <Input
        fullWidth
        value={form.inventoryNumber}
        placeholder="Внутренний номер"
        onChange={(event) =>
          setForm((prev) => ({ ...prev, inventoryNumber: event.target.value }))}
      />
    </TextField>
  ) : null;

  // Остальные поля карточки: при заведении — под «Дополнительные параметры»,
  // при правке лежат плоско. Инвентарный номер при заведении основной.
  const cardFields = (
    <>
      {isEdit ? inventoryNumberField : null}

      {!hideItemNumbers ? (
        <TextField className="w-full">
          <Label>Серийный номер</Label>
          <Input
            fullWidth
            value={form.serialNumber}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, serialNumber: event.target.value }))}
          />
        </TextField>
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
          onChange={(event) => setForm((prev) => ({ ...prev, purchasedAt: event.target.value }))}
        />
      </TextField>

      <TextField className="w-full sm:col-span-2">
        <Label>Описание</Label>
        <TextArea
          value={form.description}
          rows={3}
          onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
        />
      </TextField>
    </>
  );

  return (
    <>
      <InventorySheet
        isOpen={isOpen}
        title={isEdit ? 'Изменение карточки' : 'Новая позиция'}
        hint={isEdit
          ? 'Наименование правится у вида имущества. Организация, вид и статус меняются отдельными операциями во вкладке «Операции».'
          : undefined}
        canSubmit={canSubmit}
        isSubmitting={saveLoading || isSubmitting}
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
          {isEdit ? (
            cardFields
          ) : (
            <>
              <InventoryPickerField
                className="sm:col-span-2"
                label="Владелец"
                value={form.userLabel}
                placeholder="Не назначен"
                hint="Без владельца позиция считается лежащей на складе"
                onOpen={() => setUserPickerOpen(true)}
                onClear={() => setForm((prev) => ({ ...prev, userId: '', userLabel: null }))}
              />

              {/* Категорию здесь не выбирают: она приезжает с видом имущества. */}
              <InventoryPickerField
                className="sm:col-span-2"
                label="Вид имущества *"
                value={form.nomenclatures.map((row) => row.label).join(', ') || null}
                placeholder="Вид не выбран"
                hint="Наименование позиции берётся отсюда. Поиск идёт по справочнику на сервере"
                onOpen={() => setNomenclaturePickerOpen(true)}
              />

              {!isMultiKind ? (
                <TextField className="w-full sm:col-span-2" isInvalid={!isQuantityValid}>
                  <Label>Количество</Label>
                  <Input
                    fullWidth
                    inputMode="numeric"
                    value={form.quantity}
                    onChange={(event) =>
                      setForm((prev) => ({ ...prev, quantity: event.target.value }))}
                  />
                  <p
                    className={isQuantityValid ? 'text-muted mt-1 text-xs' : 'text-danger mt-1 text-xs'}
                    role={isQuantityValid ? undefined : 'alert'}
                  >
                    {isQuantityValid
                      ? (isBatch
                        ? `Будет заведено ${quantity} отдельных карточек. Номера у них пустые — проставите по мере наклейки бирок`
                        : 'Одинаковых вещей из одной поставки можно завести сразу несколько')
                      : `Целое число от 1 до ${MAX_ITEM_QUANTITY}`}
                  </p>
                </TextField>
              ) : null}

              {inventoryNumberField}

              {/* Всё, что обычно заполняют не сразу. Свёрнуто по умолчанию: на приёмке
                  партии заполняют вид, владельца и количество, остальное дописывают
                  потом по карточкам. */}
              <Disclosure id="extra-params" className={EXTRA_PANEL_CLASS}>
                <Disclosure.Heading>
                  <Disclosure.Trigger className={EXTRA_TRIGGER_CLASS}>
                    <span className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
                      <span>Дополнительные параметры</span>
                      <Disclosure.Indicator className="text-muted ml-0 shrink-0">
                        <ChevronDown className="size-4" />
                      </Disclosure.Indicator>
                    </span>
                  </Disclosure.Trigger>
                </Disclosure.Heading>
                <Disclosure.Content className={EXTRA_SURFACE_CLASS}>
                  <Disclosure.Body className="border-border grid gap-4 border-t px-3 py-4 sm:grid-cols-2">
                    <InventoryPickerField
                      label="Организация"
                      value={form.organizationId ? organizationLabel : null}
                      placeholder="Не выбрана"
                      hint="За кем числится позиция. Без организации её увидит только главный администратор — остальным сервер откажет при сохранении"
                      onOpen={() => setOrgPickerOpen(true)}
                      onClear={() => {
                        setOrganizationLabel(null);
                        setForm((prev) => ({ ...prev, organizationId: '' }));
                      }}
                    />

                    <Select
                      className="w-full"
                      value={form.status}
                      onChange={(next: Key | null) =>
                        setForm((prev) => ({ ...prev, status: next ? String(next) : 'in_use' }))}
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

                    <InventoryPickerField
                      className="sm:col-span-2"
                      label="Документ поступления"
                      value={form.updLabel}
                      placeholder="Без документа"
                      hint="По какому УПД приехала позиция. Можно оставить пустым — старое имущество приехало без документа"
                      onOpen={() => setUpdPickerOpen(true)}
                    />

                    {cardFields}
                  </Disclosure.Body>
                </Disclosure.Content>
              </Disclosure>
            </>
          )}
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

      <UserAssignDialog
        title="Кому закрепить позицию"
        description="Сотрудник должен работать в выбранной организации или её подразделении."
        errorMessage="Не удалось выбрать владельца"
        isOpen={isUserPickerOpen}
        onAssign={async (user) => {
          setForm((prev) => ({
            ...prev,
            userId: String(user.id),
            userLabel: formatUserFull({
              id: user.id,
              lastname: user.lastname ?? '-',
              firstname: user.firstname ?? '-',
              patronymic: user.patronymic ?? '-',
              login: user.login ?? null,
            }),
          }));
        }}
        onOpenChange={setUserPickerOpen}
      />

      <InventoryNomenclatureMultiPickerModal
        isOpen={isNomenclaturePickerOpen}
        value={form.nomenclatures}
        onApply={(nomenclatures) => setForm((prev) => ({ ...prev, nomenclatures }))}
        onOpenChange={setNomenclaturePickerOpen}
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
