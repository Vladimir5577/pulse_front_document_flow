'use client';

import { CircleInfo, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useCallback, useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import { fetchInventoryDictionary } from '@/redux/inventory/inventoryDictionariesThunk';
import {
  createInventoryDocument,
  uploadInventoryDocumentAttachment,
} from '@/redux/inventory/inventoryDocumentsThunk';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { InventoryDocumentInput } from '@/types/features/inventory';

import type { CreatableDocumentType } from './constants';
import {
  createEmptyLineDraft,
  lineDraftToInput,
  type DocumentLineDraft,
} from './documentDraft';
import { DOCUMENT_FORM_CONFIGS } from './documentFormConfig';
import { DocumentLinesEditor, validateLineDraft } from './DocumentLinesEditor';
import { DocumentScansPicker } from './DocumentScansPicker';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';
const DICTIONARIES_PAGE_SIZE = 100;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export type InventoryDocumentCreateSheetProps = {
  documentType: CreatableDocumentType | null;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Вызывается после успешного создания черновика (id — для открытия карточки). */
  onCreated: (documentId: number) => void;
};

/**
 * Мастер создания черновика. Общая часть всех типов — таблица строк,
 * состав полей задаётся конфигом `DOCUMENT_FORM_CONFIGS`.
 * Сканы грузятся следом за созданием черновика (`POST /documents` → `POST /{id}/attachments`).
 */
export function InventoryDocumentCreateSheet({
  documentType,
  isOpen,
  onOpenChange,
  onCreated,
}: InventoryDocumentCreateSheetProps) {
  const dispatch = useAppDispatch();
  const warehouses = useAppSelector((state) => state.inventoryDictionaries.warehouses.items);
  const rooms = useAppSelector((state) => state.inventoryDictionaries.rooms.items);
  const basisTypes = useAppSelector((state) => state.inventoryDictionaries.basisTypes.items);

  const [docDate, setDocDate] = useState(todayIsoDate);
  const [externalNumber, setExternalNumber] = useState('');
  const [externalDate, setExternalDate] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierInn, setSupplierInn] = useState('');
  const [basisTypeId, setBasisTypeId] = useState('');
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [defaultManagingWarehouseId, setDefaultManagingWarehouseId] = useState('');
  const [lines, setLines] = useState<DocumentLineDraft[]>([]);
  const [scanFiles, setScanFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const config = documentType ? DOCUMENT_FORM_CONFIGS[documentType] : null;

  const resetForm = useCallback(() => {
    setDocDate(todayIsoDate());
    setExternalNumber('');
    setExternalDate('');
    setSupplierName('');
    setSupplierInn('');
    setBasisTypeId('');
    setReason('');
    setComment('');
    setDefaultManagingWarehouseId('');
    setLines([createEmptyLineDraft()]);
    setScanFiles([]);
    setFormError(null);
  }, []);

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  // Справочники — из существующего слайса; догружаем полную страницу только если пусто.
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (warehouses.length === 0) {
      void dispatch(fetchInventoryDictionary('warehouses', { pageSize: DICTIONARIES_PAGE_SIZE }));
    }
    if (rooms.length === 0) {
      void dispatch(fetchInventoryDictionary('rooms', { pageSize: DICTIONARIES_PAGE_SIZE }));
    }
    if (basisTypes.length === 0) {
      void dispatch(fetchInventoryDictionary('basisTypes', { pageSize: DICTIONARIES_PAGE_SIZE }));
    }
  }, [basisTypes.length, dispatch, isOpen, rooms.length, warehouses.length]);

  const handleSubmit = async () => {
    if (!config) {
      return;
    }

    if (lines.length === 0) {
      setFormError('Добавьте хотя бы одну строку документа.');
      return;
    }
    const invalidIndex = lines.findIndex((line) => validateLineDraft(line, config) !== null);
    if (invalidIndex >= 0) {
      const message = validateLineDraft(lines[invalidIndex], config);
      setFormError(`Строка ${invalidIndex + 1}: ${message ?? 'проверьте заполнение'}.`);
      return;
    }
    setFormError(null);

    const parsedBasisTypeId = basisTypeId !== '' ? Number(basisTypeId) : null;
    const parsedManagingWarehouseId =
      defaultManagingWarehouseId !== '' ? Number(defaultManagingWarehouseId) : null;

    const input: InventoryDocumentInput = {
      type: config.type,
      doc_date: docDate !== '' ? docDate : null,
      comment: comment.trim() !== '' ? comment.trim() : null,
      default_managing_warehouse_id: parsedManagingWarehouseId,
      lines: lines.map((line) =>
        lineDraftToInput(line, {
          hasFromSide: config.hasFromSide,
          hasToSide: config.hasToSide,
        }),
      ),
    };
    if (config.hasReceiptFields) {
      input.external_number = externalNumber.trim() !== '' ? externalNumber.trim() : null;
      input.external_date = externalDate !== '' ? externalDate : null;
      input.supplier_name = supplierName.trim() !== '' ? supplierName.trim() : null;
      input.supplier_inn = supplierInn.trim() !== '' ? supplierInn.trim() : null;
    }
    if (config.hasWriteoffFields) {
      input.basis_type_id = parsedBasisTypeId;
      input.reason = reason.trim() !== '' ? reason.trim() : null;
    }

    setSubmitting(true);
    try {
      const document = await dispatch(createInventoryDocument(input));

      let scansUploaded = true;
      for (const file of scanFiles) {
        try {
          // Загружаем сами — ошибки уже показаны toast-ом из thunk, не прерываем очередь.
          await dispatch(uploadInventoryDocumentAttachment(document.id, file));
        } catch {
          scansUploaded = false;
        }
      }

      toast.success(`Черновик «${config.title}» создан`);
      if (!scansUploaded) {
        toast.warning('Не все сканы удалось загрузить', {
          description: 'Добавьте их в карточке черновика — без скана документ не провести.',
        });
      }
      onOpenChange(false);
      onCreated(document.id);
    } catch {
      // Ошибка уже показана toast-ом (inventoryErrorMessage) — форму оставляем открытой.
    } finally {
      setSubmitting(false);
    }
  };

  const handleManagingWarehouseChange = (key: Key | null) => {
    setDefaultManagingWarehouseId(key == null ? '' : String(key));
  };

  const handleBasisTypeChange = (key: Key | null) => {
    setBasisTypeId(key == null ? '' : String(key));
  };

  return (
    <Sheet
      isDismissable={!submitting}
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!submitting) {
          onOpenChange(open);
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={submitting}
                  variant="ghost"
                  onPress={() => onOpenChange(false)}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {config ? `Новый документ: ${config.title}` : 'Новый документ'}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {config ? (
                <div className="flex w-full flex-col gap-4">
                  {config.type === 'initial_balance' ? (
                    <p className="text-muted flex items-start gap-2 text-xs">
                      <CircleInfo className="mt-0.5 size-4 shrink-0" />
                      Ввод остатков доступен только администратору инвентаризации.
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextField className="w-full" name="doc-date">
                      <Label>Дата документа</Label>
                      <Input
                        aria-label="Дата документа"
                        disabled={submitting}
                        type="date"
                        value={docDate}
                        variant="secondary"
                        onChange={(event) => setDocDate(event.target.value)}
                      />
                    </TextField>

                    <Select
                      aria-label="Управляющий склад по умолчанию"
                      className="w-full"
                      isDisabled={submitting}
                      placeholder="Не выбран"
                      value={defaultManagingWarehouseId || null}
                      onChange={handleManagingWarehouseChange}
                    >
                      <Label>Управляющий склад по умолчанию</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          <ListBox.Item id="" textValue="— Не выбран —">
                            — Не выбран —
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                          {warehouses.map((warehouse) => (
                            <ListBox.Item
                              key={warehouse.id}
                              id={String(warehouse.id)}
                              textValue={warehouse.name}
                            >
                              {warehouse.name}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                  </div>

                  {config.hasReceiptFields ? (
                    <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
                      <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
                        Реквизиты УПД
                      </legend>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <TextField className="w-full" name="external-number">
                          <Label>Номер УПД</Label>
                          <Input
                            aria-label="Номер УПД"
                            disabled={submitting}
                            value={externalNumber}
                            variant="secondary"
                            onChange={(event) => setExternalNumber(event.target.value)}
                          />
                        </TextField>
                        <TextField className="w-full" name="external-date">
                          <Label>Дата УПД</Label>
                          <Input
                            aria-label="Дата УПД"
                            disabled={submitting}
                            type="date"
                            value={externalDate}
                            variant="secondary"
                            onChange={(event) => setExternalDate(event.target.value)}
                          />
                        </TextField>
                        <TextField className="w-full" name="supplier-name">
                          <Label>Поставщик</Label>
                          <Input
                            aria-label="Поставщик"
                            disabled={submitting}
                            value={supplierName}
                            variant="secondary"
                            onChange={(event) => setSupplierName(event.target.value)}
                          />
                        </TextField>
                        <TextField className="w-full" name="supplier-inn">
                          <Label>ИНН поставщика (необязательно)</Label>
                          <Input
                            aria-label="ИНН поставщика"
                            inputMode="numeric"
                            disabled={submitting}
                            value={supplierInn}
                            variant="secondary"
                            onChange={(event) =>
                              setSupplierInn(event.target.value.replace(/[^0-9]/g, ''))
                            }
                          />
                        </TextField>
                      </div>
                      <p className="text-muted text-xs">
                        Для проведения обязательны номер и дата УПД, поставщик и хотя бы один скан.
                      </p>
                    </fieldset>
                  ) : null}

                  {config.hasWriteoffFields ? (
                    <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-3">
                      <legend className="text-muted px-1 text-xs font-semibold uppercase tracking-wide">
                        Основание списания
                      </legend>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select
                          aria-label="Тип основания"
                          className="w-full"
                          isDisabled={submitting}
                          placeholder="Выберите тип основания"
                          value={basisTypeId || null}
                          onChange={handleBasisTypeChange}
                        >
                          <Label>Тип основания</Label>
                          <Select.Trigger>
                            <Select.Value />
                            <Select.Indicator />
                          </Select.Trigger>
                          <Select.Popover>
                            <ListBox>
                              {basisTypes.map((basisType) => (
                                <ListBox.Item
                                  key={basisType.id}
                                  id={String(basisType.id)}
                                  textValue={basisType.name}
                                >
                                  {basisType.name}
                                  <ListBox.ItemIndicator />
                                </ListBox.Item>
                              ))}
                            </ListBox>
                          </Select.Popover>
                        </Select>
                        <TextField className="w-full" name="reason">
                          <Label>Причина списания</Label>
                          <Input
                            aria-label="Причина списания"
                            disabled={submitting}
                            value={reason}
                            variant="secondary"
                            onChange={(event) => setReason(event.target.value)}
                          />
                        </TextField>
                      </div>
                      <p className="text-muted text-xs">
                        Для проведения обязательны тип основания, причина и скан акта.
                      </p>
                    </fieldset>
                  ) : null}

                  <TextField className="w-full" name="comment">
                    <Label>Комментарий (необязательно)</Label>
                    <TextArea
                      aria-label="Комментарий"
                      disabled={submitting}
                      rows={2}
                      value={comment}
                      variant="secondary"
                      onChange={(event) => setComment(event.target.value)}
                    />
                  </TextField>

                  <DocumentLinesEditor
                    config={config}
                    disabled={submitting}
                    lines={lines}
                    rooms={rooms}
                    warehouses={warehouses}
                    onChange={setLines}
                  />

                  {config.scanRequiredForPosting ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-warning flex items-start gap-2 text-xs">
                        <CircleInfo className="mt-0.5 size-4 shrink-0" />
                        Без скана документ нельзя будет провести — приложите файл сейчас или позже
                        в карточке черновика.
                      </p>
                      <DocumentScansPicker
                        disabled={submitting}
                        files={scanFiles}
                        onChange={setScanFiles}
                      />
                    </div>
                  ) : (
                    <DocumentScansPicker
                      disabled={submitting}
                      files={scanFiles}
                      onChange={setScanFiles}
                    />
                  )}

                  {formError ? (
                    <p className="text-danger text-sm" role="alert">
                      {formError}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </Sheet.Body>

            <Sheet.Footer className="flex shrink-0 flex-col gap-3 border-t border-separator px-4 py-4 sm:px-6">
              <p className="text-muted text-left text-xs">
                Создаётся черновик: номер присваивается при проведении, до этого документ можно
                править и удалить.
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting}
                  type="button"
                  variant="tertiary"
                  onPress={() => onOpenChange(false)}
                >
                  Отмена
                </Button>
                <Button
                  className="w-full sm:w-auto"
                  isDisabled={submitting || !config}
                  type="button"
                  variant="primary"
                  onPress={() => void handleSubmit()}
                >
                  {submitting ? <Spinner size="sm" color="accent" /> : null}
                  Создать черновик
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
