'use client';

import { ArrowLeft, ArrowRight, Xmark } from '@gravity-ui/icons';
import { Button, Checkbox, Input, Modal, Spinner, Switch, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { canPreviewDocumentFile } from '@/features/DocumentsFlow/DocumentDetail/documentFilesIndex';
import { DocumentsFlowTextFilter } from '@/features/DocumentsFlow/DocumentsFlowTextFilter';
import { FilePreview, fileKind } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { downloadAuthedFile } from '@/lib/download';
import { WikiText } from '@/components/WikiText';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import {
  decidePurchaseTask,
  deletePurchaseFile,
  detachPurchaseContract,
  fetchPurchaseApprovedContracts,
  attachPurchaseContract,
  sendPurchaseTriage,
  syncPurchaseDetail,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprovedContract,
  PurchaseApprover,
  PurchaseDetail,
  PurchaseFile,
  PurchaseTriagePayload,
} from '@/types/features/purchases';

import { DEFAULT_PURCHASE_PAGE_SIZE, PURCHASE_FILE_TYPE_CHOICES } from '../constants';
import { formatPurchaseAmount, nextStagePurpose, purchaseDecisionActionLabel } from '../utils/utils';
import { InformationHint } from '../components/InformationHint';
import {
  PurchaseBindingDocuments,
  PurchaseItemBinding,
  purchaseBindingGaps,
  purchaseItemInvoiceColor,
  usePurchaseBindings,
} from '../components/PurchaseDocumentBindings';

interface PurchaseDecisionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Inbox — карточки целиком, отдаёт /decision-required. */
  queue: PurchaseDetail[];
  isLoading: boolean;
  /** Открыть сразу эту заявку; дальше карусель по остальным. */
  initialPurchaseId?: number | null;
  /** Заявка получила решение и уходит из очереди. */
  onDecided: (purchaseId: number) => void;
}

/** Правки состава: галочка, количество и цена. Цену меняет только отдел закупок. */
type ItemDraft = Record<number, { included: boolean; quantity: string; price: string }>;

const buildDraft = (purchase: PurchaseDetail | undefined): ItemDraft => {
  const draft: ItemDraft = {};
  for (const item of purchase?.items ?? []) {
    if (item.id != null) {
      draft[item.id] = {
        included: !item.excluded,
        quantity: item.approvedQuantity ?? item.quantity,
        // У позиции со склада сервер отдаёт ноль: в черновик его не берём, иначе
        // после снятия отметки в поле остался бы ноль вместо настоящей цены.
        price: item.inStock ? '' : item.estimatedPrice,
      };
    }
  }

  return draft;
};

const trimZeros = (value: string): string =>
  value.includes('.') ? value.replace(/\.?0+$/, '') : value;

function ConfirmedContractPicker({
  isOpen,
  purchaseId,
  isDisabled,
  onOpenChange,
  onPick,
}: {
  isOpen: boolean;
  purchaseId: number;
  isDisabled: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (contractId: number) => void;
}) {
  const dispatch = useAppDispatch();
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PurchaseApprovedContract[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      setSearch(searchDraft);
      setPage(1);
    }, 400);
    return () => clearTimeout(handle);
  }, [searchDraft]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    void dispatch(fetchPurchaseApprovedContracts({ page, search, confirmed: true }))
      .then((data) => {
        if (!cancelled) {
          setItems(data.items.filter((item) => !item.relatedRequests.some((request) => request.id === purchaseId)));
          setTotal(data.pagination.total_items);
          setTotalPages(Math.max(1, data.pagination.total_pages));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, isOpen, page, purchaseId, search]);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top">
        <Modal.Dialog className="max-w-lg">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>Подтвержденные договоры</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            <DocumentsFlowTextFilter
              aria-label="Поиск по договорам"
              placeholder="Название договора"
              value={searchDraft}
              onChange={setSearchDraft}
            />
            {loading ? (
              <div className="flex justify-center py-8">
                <Spinner size="lg" color="accent" />
              </div>
            ) : items.length === 0 ? (
              <div className="text-muted text-sm pt-5">
                Подтвержденных договоров нет.
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <Button
                      fullWidth
                      variant="ghost"
                      className="justify-start"
                      isDisabled={isDisabled}
                      onPress={() => onPick(item.id)}
                    >
                      <span className="min-w-0 truncate">{item.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {!loading && total > DEFAULT_PURCHASE_PAGE_SIZE ? (
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                totalItems={total}
                itemsPerPage={DEFAULT_PURCHASE_PAGE_SIZE}
                isLoading={loading}
                onPageChange={setPage}
              />
            ) : null}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export function PurchaseDecisionModal({
  isOpen,
  onOpenChange,
  queue,
  isLoading,
  initialPurchaseId = null,
  onDecided,
}: PurchaseDecisionModalProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  const [assignments, setAssignments] = useState<Record<number, number[]>>({});
  const [items, setItems] = useState<ItemDraft>({});
  const [isSaving, setSaving] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previewFile, setPreviewFile] = useState<PurchaseFile | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const didSeek = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void dispatch(fetchPurchaseApprovers())
      .then(setApprovers)
      .catch(() => {
        // apiFetch показывает toast
      });
  }, [dispatch, isOpen]);

  useEffect(() => {
    didSeek.current = false;
  }, [initialPurchaseId, isOpen]);

  useEffect(() => {
    if (!isOpen || didSeek.current) {
      return;
    }
    if (initialPurchaseId == null) {
      setIndex(0);
      didSeek.current = true;
      return;
    }
    const found = queue.findIndex((item) => item.id === initialPurchaseId);
    if (found >= 0) {
      setIndex(found);
      didSeek.current = true;
    }
  }, [initialPurchaseId, isOpen, queue]);

  useEffect(() => {
    if (index >= queue.length) {
      setIndex(Math.max(0, queue.length - 1));
    }
  }, [index, queue.length]);

  const purchase = queue[index];
  const myTask = purchase?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === purchase.actions.activeTaskId);
  const myStage = purchase?.stages.find((stage) =>
    stage.tasks.some((task) => task.id === purchase.actions.activeTaskId),
  );
  const isTriage = myStage?.purpose.value === 'TRIAGE';

  // По id и открытию, а не по объекту: загрузка счёта и раскладка обновляют
  // заявку в очереди, и набранные количество и цена не должны при этом сбрасываться.
  const purchaseId = purchase?.id;
  useEffect(() => {
    setItems(buildDraft(purchase));
    setAssignments({});
    setFiles([]);
    setPreviewFile(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchaseId, isOpen]);

  const bindings = usePurchaseBindings(purchaseId);

  // Отметку «на складе» сняли: сервер вернул настоящую цену — кладём её в пустой черновик.
  const stockKey = purchase?.items.map((item) => `${item.id}:${item.inStock}`).join(',');
  useEffect(() => {
    setItems((current) => {
      const next = { ...current };
      for (const item of purchase?.items ?? []) {
        if (item.id != null && !item.inStock && next[item.id]?.price === '') {
          next[item.id] = { ...next[item.id], price: item.estimatedPrice };
        }
      }

      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockKey]);

  useEffect(() => {
    if (isOpen && !isLoading && queue.length === 0) {
      onOpenChange(false);
      toast.success('Заявок на решение больше нет');
    }
  }, [isLoading, isOpen, onOpenChange, queue.length]);

  const draftAmount = useMemo(() => {
    if (!purchase) {
      return 0;
    }

    return purchase.items.reduce((sum, item) => {
      const draft = item.id != null ? items[item.id] : undefined;
      if (isTriage && (!draft || !draft.included)) {
        return sum;
      }
      if (!isTriage && item.excluded) {
        return sum;
      }
      const quantity = Number((draft?.quantity ?? item.approvedQuantity ?? item.quantity).replace(',', '.'));
      // Позиция со склада не покупается: цена ноль.
      const price = item.inStock ? 0 : Number((draft?.price ?? item.estimatedPrice).replace(',', '.'));

      return Number.isFinite(quantity) && Number.isFinite(price) ? sum + quantity * price : sum;
    }, 0);
  }, [isTriage, items, purchase]);

  const hasIncluded = isTriage
    ? Object.values(items).some((item) => item.included)
    : (purchase?.items.some((item) => !item.excluded) ?? false);

  const isFinalDecision = useMemo(() => {
    if (!purchase) {
      return false;
    }
    const activeStage = purchase.stages.find((stage) =>
      stage.tasks.some((task) => task.id === purchase.actions.activeTaskId),
    );
    if (!activeStage) {
      return false;
    }
    const sourcingPositions = purchase.stages
      .filter((stage) => stage.purpose.value === 'SOURCING')
      .map((stage) => stage.position);

    return sourcingPositions.length > 0 && activeStage.position > Math.min(...sourcingPositions);
  }, [purchase]);

  const assignableStages = useMemo(
    () => purchase?.actions.assignableStages ?? [],
    [purchase],
  );

  const poolFor = useCallback(
    (candidateRoleCode: string | null): PurchaseApprover[] =>
      approvers.filter(
        (approver) =>
          approver.roles.some((role) => role.code === candidateRoleCode)
          && approver.user.id !== purchase?.createdBy?.id,
      ),
    [approvers, purchase?.createdBy?.id],
  );

  const assignedCount = Object.values(assignments).reduce((sum, ids) => sum + ids.length, 0);
  /** Состав правят директор на разборе и отдел закупок в том же окне решения. */
  const editsLines = isTriage || myTask?.approverRole?.value === 'PURCHASE_DEPARTMENT';

  const finish = useCallback(
    (purchaseId: number, successMessage: string) => {
      toast.success(successMessage);
      onDecided(purchaseId);
    },
    [onDecided],
  );

  const decideTriage = useCallback(
    async (payload: PurchaseTriagePayload, successMessage: string) => {
      if (!purchase) {
        return;
      }

      setSaving(true);
      try {
        await dispatch(sendPurchaseTriage(purchase.id, payload));
        finish(purchase.id, successMessage);
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, finish, purchase],
  );

  const handleSend = useCallback(async () => {
    if (!purchase) {
      return;
    }

    const successMessage = isFinalDecision
      ? 'Заявка согласована и ушла дальше по маршруту'
      : assignedCount > 0
        ? 'Заявка отправлена дальше, согласанты назначены'
        : 'Заявка отправлена дальше по маршруту';

    await decideTriage(
      {
        action: 'send',
        assignments: assignableStages.length > 0 ? assignments : {},
        items: purchase.items
          .filter((item) => item.id != null)
          .map((item) => ({
            id: item.id as number,
            included: items[item.id as number]?.included ?? true,
            quantity: items[item.id as number]?.quantity,
          })),
      },
      successMessage,
    );
  }, [assignedCount, assignments, assignableStages.length, decideTriage, isFinalDecision, items, purchase]);

  const handleAttachContract = useCallback(async (contractId: number) => {
    if (!purchase) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(attachPurchaseContract(purchase.id, contractId));
      setPickerOpen(false);
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, purchase]);

  const handleDetachContract = useCallback(async (contractId: number, name: string) => {
    if (!purchase) {
      return;
    }
    const ok = await confirmDialog({
      title: `Открепить «${name}»?`,
      confirmLabel: 'Открепить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(detachPurchaseContract(purchase.id, contractId));
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [confirmDialog, dispatch, purchase]);

  const handleRemoveContract = useCallback(async (file: PurchaseFile) => {
    if (!purchase) {
      return;
    }
    const ok = await confirmDialog({
      title: `Удалить «${file.originalName}»?`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(deletePurchaseFile(purchase.id, file.id, syncPurchaseDetail));
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [confirmDialog, dispatch, purchase]);

  const handleApproveTask = useCallback(async () => {
    if (!purchase || purchase.actions.activeTaskId == null) {
      return;
    }

    setSaving(true);
    try {
      for (const file of files) {
        await dispatch(uploadPurchaseFile(purchase.id, file, myTask?.requiresFileType ?? 'OTHER'));
      }
      await dispatch(decidePurchaseTask(
        purchase.id,
        purchase.actions.activeTaskId,
        'approve',
        undefined,
        editsLines && !isTriage
          ? purchase.items.flatMap((item) => (
            item.id == null || item.excluded
              ? []
              : [{
                id: item.id,
                included: true,
                quantity: items[item.id]?.quantity,
                estimatedPrice: item.inStock ? undefined : items[item.id]?.price,
              }]
          ))
          : undefined,
      ));
      finish(
        purchase.id,
        myTask?.approverRole?.value === 'FINANCE_DIRECTOR'
          ? 'Оплачено'
          : myStage?.purpose.value === 'DELIVERY'
            ? 'Получение подтверждено'
            : 'Согласовано',
      );
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, editsLines, files, finish, isTriage, items, myStage, myTask, purchase]);

  const handleReject = useCallback(async () => {
    if (!purchase) {
      return;
    }

    const result = await promptDialog({
      title: isTriage ? 'Мотивированный отказ' : 'Вернуть на доработку',
      label: isTriage ? 'Причина' : 'Комментарий для заявителя (обязательно)',
      placeholder: isTriage ? 'Что не так с заявкой и что исправить' : 'Что нужно исправить?',
      confirmLabel: isTriage ? 'Вернуть на доработку' : 'Вернуть',
      required: true,
      multiline: true,
      attachFile: true,
    });
    if (!result) {
      return;
    }

    setSaving(true);
    try {
      for (const file of result.files) {
        await dispatch(uploadPurchaseFile(purchase.id, file, 'OTHER'));
      }
      if (isTriage) {
        await dispatch(sendPurchaseTriage(purchase.id, { action: 'reject', reason: result.value }));
        finish(purchase.id, 'Заявка возвращена заявителю на доработку');
        return;
      }
      if (purchase.actions.activeTaskId == null) {
        return;
      }
      await dispatch(decidePurchaseTask(purchase.id, purchase.actions.activeTaskId, 'reject', result.value));
      finish(purchase.id, 'Заявка возвращена на доработку');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, finish, isTriage, promptDialog, purchase]);

  const handleReturnToSourcing = useCallback(async () => {
    if (!purchase || purchase.actions.activeTaskId == null) {
      return;
    }

    const result = await promptDialog({
      title: 'Вернуть в отдел закупок',
      label: 'Что переделать (обязательно)',
      placeholder: 'Что не так с документами или ценами?',
      confirmLabel: 'Вернуть в закупки',
      required: true,
      multiline: true,
      attachFile: true,
    });
    if (!result) {
      return;
    }

    setSaving(true);
    try {
      for (const file of result.files) {
        await dispatch(uploadPurchaseFile(purchase.id, file, 'OTHER'));
      }
      await dispatch(decidePurchaseTask(purchase.id, purchase.actions.activeTaskId, 'return', result.value));
      finish(purchase.id, 'Заявка возвращена в отдел закупок');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, finish, promptDialog, purchase]);

  const handleCancel = useCallback(async () => {
    if (!purchase) {
      return;
    }

    const ok = await confirmDialog({ title: 'Вы уверены?', confirmLabel: 'Отказ', danger: true });
    if (!ok) {
      return;
    }

    await decideTriage({ action: 'cancel' }, 'Заявка отменена');
  }, [confirmDialog, decideTriage, purchase]);

  const toggleApprover = useCallback((stageId: number, userId: number | null) => {
    if (userId == null) {
      return;
    }
    setAssignments((current) => {
      const forStage = current[stageId] ?? [];

      return {
        ...current,
        [stageId]: forStage.includes(userId)
          ? forStage.filter((id) => id !== userId)
          : [...forStage, userId],
      };
    });
  }, []);

  const contractFiles = purchase?.files.filter((file) => file.type.value === 'CONTRACT') ?? [];
  const needsContractReview = !isTriage && myTask?.contractReview != null && (purchase?.actions.canApproveTask ?? false);
  const contractReviewPassed = myTask?.contractReviewPassed === true;
  const requiredFileType = !isTriage ? myTask?.requiresFileType ?? null : null;
  const requiredFileLabel = PURCHASE_FILE_TYPE_CHOICES.find(
    (choice) => choice.value === requiredFileType,
  )?.label;
  // Счета грузятся сразу и раскладываются по позициям — у них свой блок и своя проверка.
  const isInvoiceStep = requiredFileType === 'INVOICE';
  const isContractStep = requiredFileType === 'CONTRACT';
  const savedContracts = isContractStep
    ? purchase?.files.filter((file) => file.type.value === 'CONTRACT') ?? []
    : [];
  const linkedContracts = isContractStep
    ? (purchase?.contracts ?? []).filter((contract) => (
      contract.file == null || !savedContracts.some((file) => file.id === contract.file?.id)
    ))
    : [];
  const canBind = !isTriage && (purchase?.actions.canBindDocuments ?? false);
  const showBindings = canBind && purchase != null && (
    isInvoiceStep
    || purchase.files.some((file) => file.type.value === 'INVOICE')
    || contractFiles.length > 1
  );
  const bindingGaps = isInvoiceStep && purchase ? purchaseBindingGaps(purchase) : null;
  const hasRequiredFile = isInvoiceStep
    ? bindingGaps == null
    : requiredFileType == null
      || files.length > 0
      || (purchase?.files.some((file) => file.type.value === requiredFileType) ?? false)
      || (isContractStep && (purchase?.contracts?.length ?? 0) > 0);
  const primaryLabel = isTriage && !isFinalDecision
    ? 'Отправить дальше'
    : purchaseDecisionActionLabel(myStage?.purpose.value, myTask?.title, myTask?.assignmentType, myStage?.candidateRole?.label, myTask?.approverRole?.value, nextStagePurpose(purchase?.stages ?? [], myStage));

  return (
    <>
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container placement="top">
          <Modal.Dialog className="max-w-7xl">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading className="min-w-0 truncate" title={purchase?.title}>
                {purchase ? purchase.title : 'Заявки на решение'}
              </Modal.Heading>
              {queue.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    aria-label="Предыдущая заявка"
                    isDisabled={index <= 0 || isSaving}
                    onPress={() => setIndex((current) => Math.max(0, current - 1))}
                  >
                    <ArrowLeft className="size-4" />
                  </Button>
                  <span className="text-muted text-sm tabular-nums">
                    {index + 1} из {queue.length}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    aria-label="Следующая заявка"
                    isDisabled={index >= queue.length - 1 || isSaving}
                    onPress={() => setIndex((current) => Math.min(queue.length - 1, current + 1))}
                  >
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </Modal.Header>

            <Modal.Body>
              {isLoading || !purchase ? (
                <div className="flex justify-center py-16">
                  <Spinner size="lg" color="accent" />
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-[1fr_360px]">
                  <section className="min-w-0 space-y-4">
                    <div>
                      <p className="text-muted text-xs">
                        №{purchase.id}
                        {purchase.createdBy?.name ? ` · ${purchase.createdBy.name}` : ''}
                        {purchase.organization.path ? ` · ${purchase.organization.path}` : ''}
                      </p>
                    </div>

                    {purchase.description ? (
                      <p className="text-sm whitespace-pre-wrap"><WikiText text={purchase.description} /></p>
                    ) : (
                      <p className="text-muted text-sm">Описание не заполнено.</p>
                    )}

                    <ul className="divide-default-200 divide-y">
                      {purchase.items.map((item) => {
                        const draft = item.id != null ? items[item.id] : undefined;
                        const included = isTriage ? (draft?.included ?? true) : !item.excluded;

                        return (
                          <li
                            key={item.id ?? item.name}
                            className="flex items-center gap-3 border-l-4 border-l-transparent py-2 pl-2"
                            style={{ borderLeftColor: purchaseItemInvoiceColor(purchase, item) ?? undefined }}
                          >
                            {isTriage ? (
                              <Checkbox
                                aria-label={`Закупать «${item.name}»`}
                                isSelected={included}
                                isDisabled={isSaving}
                                onChange={(selected) =>
                                  item.id != null
                                  && setItems((current) => ({
                                    ...current,
                                    [item.id as number]: {
                                      included: selected,
                                      quantity: current[item.id as number]?.quantity ?? item.quantity,
                                      price: current[item.id as number]?.price ?? item.estimatedPrice,
                                    },
                                  }))}
                              >
                                <Checkbox.Content>
                                  <Checkbox.Control>
                                    <Checkbox.Indicator />
                                  </Checkbox.Control>
                                </Checkbox.Content>
                              </Checkbox>
                            ) : null}

                            <div className="flex min-w-0 flex-1 items-center gap-1">
                              <span
                                className={`min-w-0 truncate text-sm ${included ? 'text-foreground' : 'text-muted line-through'}`}
                              >
                                {item.name}
                              </span>
                              <InformationHint text={item.description?.trim() || 'Без описания'} />
                            </div>

                            {editsLines ? (
                              <TextField
                                aria-label={`Количество «${item.name}»`}
                                className="w-24"
                                isDisabled={!included || isSaving}
                              >
                                <Input
                                  inputMode="decimal"
                                  value={trimZeros(draft?.quantity ?? item.quantity)}
                                  onChange={(event) =>
                                    item.id != null
                                    && setItems((current) => ({
                                      ...current,
                                      [item.id as number]: {
                                        included: current[item.id as number]?.included ?? true,
                                        quantity: event.target.value,
                                        price: current[item.id as number]?.price ?? item.estimatedPrice,
                                      },
                                    }))}
                                />
                              </TextField>
                            ) : (
                              <span className="text-muted w-24 text-right text-sm">
                                {trimZeros(item.approvedQuantity ?? item.quantity)}
                              </span>
                            )}
                            {editsLines && !isTriage ? (
                              <TextField
                                aria-label={`Цена «${item.name}»`}
                                className="w-28"
                                isDisabled={isSaving || item.inStock}
                              >
                                <Input
                                  inputMode="decimal"
                                  value={item.inStock ? '0' : trimZeros(draft?.price ?? item.estimatedPrice)}
                                  onChange={(event) =>
                                    item.id != null
                                    && setItems((current) => ({
                                      ...current,
                                      [item.id as number]: {
                                        included: current[item.id as number]?.included ?? true,
                                        quantity: current[item.id as number]?.quantity ?? item.quantity,
                                        price: event.target.value,
                                      },
                                    }))}
                                />
                              </TextField>
                            ) : (
                              <span className="w-28 text-right text-sm">
                                {formatPurchaseAmount(Number(item.estimatedPrice))}
                              </span>
                            )}
                            {showBindings ? (
                              <PurchaseItemBinding
                                purchase={purchase}
                                item={item}
                                bindings={bindings}
                                isDisabled={isSaving}
                              />
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>

                    <div className="flex items-baseline justify-between border-t pt-2">
                      <span className="text-muted text-sm">Итого к согласованию</span>
                      <span className="text-lg font-semibold">
                        {formatPurchaseAmount(draftAmount)}
                        {draftAmount !== purchase.totalAmount ? (
                          <span className="text-muted ml-2 text-xs line-through">
                            {formatPurchaseAmount(purchase.totalAmount)}
                          </span>
                        ) : null}
                      </span>
                    </div>

                    <div className="flex flex-wrap justify-start gap-2">
                      {purchase.actions.canRejectTask ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          isPending={isSaving}
                          onPress={() => void handleReject()}
                        >
                          {isTriage ? 'Мотивированный отказ' : 'Вернуть на доработку'}
                        </Button>
                      ) : null}
                      {purchase.actions.canReturnToSourcing ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          isPending={isSaving}
                          onPress={() => void handleReturnToSourcing()}
                        >
                          Вернуть в отдел закупок
                        </Button>
                      ) : null}
                      {isTriage ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          isPending={isSaving}
                          onPress={() => void handleCancel()}
                        >
                          Отказ
                        </Button>
                      ) : null}
                    </div>
                  </section>

                  <aside className="space-y-4 md:border-l md:pl-4">
                    {isTriage && isFinalDecision ? (
                      <p className="text-muted text-xs">
                        Итоговое решение: пакет документов собран и подписан. После
                        согласования заявка пойдёт дальше по маршруту.
                      </p>
                    ) : isTriage && assignableStages.length === 0 ? (
                      <p className="text-muted text-xs">
                        В этом маршруте нет шагов, куда назначают согласантов — заявку
                        подпишут только те, кто в нём прописан. Такой шаг добавляется на
                        экране маршрутов согласования.
                      </p>
                    ) : isTriage ? (
                      assignableStages.map((stage, index) => {
                        const pool = poolFor(stage.candidateRoleCode);
                        const selected = assignments[stage.id] ?? [];

                        return (
                          <div key={stage.id}>
                            <h4 className="text-foreground mb-2 text-sm font-semibold">
                              {stage.candidateRoleCode === 'PROFILE_DEPUTY'
                                ? 'Назначить ответственного профильного зама'
                                : stage.title}
                            </h4>
                            {pool.length === 0 ? (
                              <p className="text-muted text-xs">
                                Отметить некого: носителей нужной роли нет либо единственный
                                из них — заявитель. Роли выдаются на экране участников.
                              </p>
                            ) : (
                              <ul className="flex flex-col gap-2">
                                {pool.map((approver) => (
                                  <li key={approver.id}>
                                    <Switch
                                      className="w-full"
                                      isSelected={
                                        approver.user.id != null && selected.includes(approver.user.id)
                                      }
                                      isDisabled={isSaving}
                                      onChange={() => toggleApprover(stage.id, approver.user.id)}
                                    >
                                      <Switch.Content className="w-full flex-row items-center gap-3">
                                        <Switch.Control>
                                          <Switch.Thumb />
                                        </Switch.Control>
                                        <span className="min-w-0">
                                          <span className="block truncate text-sm text-foreground">
                                            {approver.user.name}
                                          </span>
                                          {approver.user.position ? (
                                            <span className="text-muted block truncate text-xs">
                                              {approver.user.position}
                                            </span>
                                          ) : null}
                                        </span>
                                      </Switch.Content>
                                    </Switch>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <p className="text-muted mt-2 text-xs">
                              {selected.length > 0
                                ? 'Отмеченные становятся ответственными сразу и подпишут на своём шаге.'
                                : 'Без отметки шаг будет пропущен.'}
                            </p>
                            {index === assignableStages.length - 1 && purchase.route.name ? (
                              <p className="text-muted mt-2 text-xs">Маршрут: {purchase.route.name}</p>
                            ) : null}
                          </div>
                        );
                      })
                    ) : null}

                    {showBindings ? (
                      <PurchaseBindingDocuments
                        purchase={purchase}
                        bindings={bindings}
                        isDisabled={isSaving}
                        // На шаге счетов рецензии уже утверждены: новый договор прошёл бы мимо них.
                        canAddContract={!isInvoiceStep}
                      />
                    ) : null}
                    {bindingGaps != null && purchase.actions.canApproveTask ? (
                      <p className="text-danger text-xs">{bindingGaps}</p>
                    ) : null}

                    {requiredFileType != null && !isInvoiceStep && purchase.actions.canApproveTask ? (
                      <div className="flex flex-col gap-2">
                        <span className="text-muted text-xs">
                          {isContractStep ? 'Договоры' : `Документ: ${requiredFileLabel ?? requiredFileType}`}
                        </span>
                        {savedContracts.length > 0 || linkedContracts.length > 0 || files.length > 0 ? (
                          <ul className="flex flex-col gap-1">
                            {linkedContracts.map((contract) => (
                              <li key={contract.id} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
                                  onClick={() => {
                                    const file = contract.file;
                                    if (file == null) {
                                      return;
                                    }
                                    if (canPreviewDocumentFile(fileKind(file))) {
                                      setPreviewFile(file);
                                      return;
                                    }
                                    void downloadAuthedFile(file.downloadUrl, file.originalName);
                                  }}
                                >
                                  {contract.name}
                                </button>
                                <Button
                                  isIconOnly
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Открепить ${contract.name}`}
                                  isDisabled={isSaving}
                                  onPress={() => void handleDetachContract(contract.id, contract.name)}
                                >
                                  <Xmark className="size-3" />
                                </Button>
                              </li>
                            ))}
                            {savedContracts.map((file) => (
                              <li key={file.id} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  className="text-foreground min-w-0 flex-1 cursor-pointer truncate text-left text-sm hover:underline"
                                  onClick={() => {
                                    if (canPreviewDocumentFile(fileKind(file))) {
                                      setPreviewFile(file);
                                      return;
                                    }
                                    void downloadAuthedFile(file.downloadUrl, file.originalName);
                                  }}
                                >
                                  {file.originalName}
                                </button>
                                {isContractStep && file.canDelete ? (
                                  <Button
                                    isIconOnly
                                    size="sm"
                                    variant="ghost"
                                    aria-label={`Удалить ${file.originalName}`}
                                    isDisabled={isSaving}
                                    onPress={() => void handleRemoveContract(file)}
                                  >
                                    <Xmark className="size-3" />
                                  </Button>
                                ) : null}
                              </li>
                            ))}
                            {files.map((file) => (
                              <li
                                key={`${file.name}-${file.size}-${file.lastModified}`}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-foreground min-w-0 truncate text-sm">{file.name}</span>
                                <Button
                                  isIconOnly
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Убрать файл ${file.name}`}
                                  isDisabled={isSaving}
                                  onPress={() => setFiles((current) => current.filter((item) => item !== file))}
                                >
                                  <Xmark className="size-3" />
                                </Button>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {isContractStep ? (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              isDisabled={isSaving}
                              onPress={() => setPickerOpen(true)}
                            >
                              Выбор из подтвержденных договоров
                            </Button>
                            <AttachmentAddZone
                              disabled={isSaving}
                              variant="trigger"
                              onAttachmentAdd={(added) => setFiles((current) => [...current, ...added])}
                            >
                              <Button size="sm" variant="secondary" isDisabled={isSaving}>
                                Загрузить новый договор
                              </Button>
                            </AttachmentAddZone>
                          </div>
                        ) : (
                          <AttachmentAddZone
                            disabled={isSaving}
                            variant="trigger"
                            onAttachmentAdd={(added) => setFiles((current) => [...current, ...added])}
                          >
                            <Button size="sm" variant="secondary" isDisabled={isSaving}>
                              Прикрепить файл
                            </Button>
                          </AttachmentAddZone>
                        )}
                        {!hasRequiredFile ? (
                          <p className="text-danger text-xs">
                            {isContractStep
                              ? 'Чтобы согласовать, нужен хотя бы один договор.'
                              : 'Без этого документа шаг не закрыть.'}
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {needsContractReview && !contractReviewPassed ? (
                      <p className="text-danger text-xs">
                        {myTask?.contractReview === 'ACCEPT'
                          ? 'Невозможно согласовать без утверждения рецензий'
                          : 'Невозможно согласовать без рецензирования договора'}
                        {contractFiles.length > 1 ? ' — по каждому договору' : ''}
                      </p>
                    ) : null}
                    {needsContractReview && contractFiles.length === 0 ? (
                      <Button fullWidth variant="primary" isDisabled>
                        {myTask?.contractReview === 'ACCEPT' ? 'Утвердить рецензии' : 'Рецензировать'}
                      </Button>
                    ) : null}
                    {/* Договоров может быть несколько: у каждого своя кнопка. */}
                    {needsContractReview ? contractFiles.map((contractFile) => (
                      <Button
                        key={contractFile.id}
                        fullWidth
                        variant={myTask?.contractReviewedFileIds.includes(contractFile.id) ? 'secondary' : 'primary'}
                        isDisabled={isSaving}
                        onPress={() => {
                          onOpenChange(false);
                          router.push(`/purchases/${purchase.id}/files/${contractFile.id}/edit`);
                        }}
                      >
                        <span className="min-w-0 truncate">
                          {myTask?.contractReview === 'ACCEPT' ? 'Утвердить рецензии' : 'Рецензировать'}
                          {contractFiles.length > 1 ? `: ${contractFile.originalName}` : ''}
                        </span>
                      </Button>
                    )) : null}
                    {(isTriage || purchase.actions.canApproveTask) ? (
                      <Button
                        fullWidth
                        variant="primary"
                        isDisabled={!hasIncluded || !hasRequiredFile || bindings.isBusy || (needsContractReview && !contractReviewPassed)}
                        isPending={isSaving}
                        onPress={() => void (isTriage ? handleSend() : handleApproveTask())}
                      >
                        {primaryLabel}
                      </Button>
                    ) : null}
                    {isTriage && !hasIncluded ? (
                      <p className="text-danger text-xs">
                        Все позиции сняты — это отказ, оформите его кнопкой отказа.
                      </p>
                    ) : null}
                  </aside>
                </div>
              )}
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
      {previewFile != null && purchase?.id != null ? (
        <FilePreview file={previewFile} purchaseId={purchase.id} onClose={() => setPreviewFile(null)} />
      ) : null}
      {purchase?.id != null ? (
        <ConfirmedContractPicker
          isOpen={pickerOpen}
          purchaseId={purchase.id}
          isDisabled={isSaving}
          onOpenChange={setPickerOpen}
          onPick={(contractId) => void handleAttachContract(contractId)}
        />
      ) : null}
    </>
  );
}
