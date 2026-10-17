'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { FilePreview } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { WikiText } from '@/components/WikiText';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import {
  decidePurchaseTask,
  deletePurchaseFile,
  detachPurchaseContract,
  attachPurchaseContract,
  sendPurchaseTriage,
  syncPurchaseDetail,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprover,
  PurchaseDetail,
  PurchaseFile,
  PurchaseTriagePayload,
} from '@/types/features/purchases';

import { PURCHASE_FILE_TYPE_CHOICES } from '../../constants';
import { nextStagePurpose, purchaseDecisionActionLabel } from '../../utils/utils';
import {
  PurchaseBindingDocuments,
  purchaseBindingGaps,
  usePurchaseBindings,
} from './BindingDocuments';
import { ContractConfirmedPickerModal } from '../ContractConfirmedPickerModal';
import { ContractFileStep } from './ContractFileStep';
import { ContractReviewStep } from './ContractReviewStep';
import { awaitsStockRelease, isValidItemNumber, Items, normalizeItemNumber, useItemDraft } from './Items';
import { TriageStep } from './TriageStep';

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
  /** Состав правят директор на разборе и отдел закупок в том же окне решения. */
  const editsLines = isTriage || myTask?.approverRole?.value === 'PURCHASE_DEPARTMENT';
  const { items, setItems, hasIncluded } = useItemDraft(purchase, isOpen, editsLines);

  const purchaseId = purchase?.id;
  useEffect(() => {
    setAssignments({});
    setFiles([]);
    setPreviewFile(null);
  }, [purchaseId, isOpen]);

  const bindings = usePurchaseBindings(purchaseId);

  useEffect(() => {
    if (isOpen && !isLoading && queue.length === 0) {
      onOpenChange(false);
      toast.success('Заявок на решение больше нет');
    }
  }, [isLoading, isOpen, onOpenChange, queue.length]);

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
  const hasInvalidItems = editsLines && purchase?.items.some((item) => {
    const draft = item.id != null ? items[item.id] : undefined;
    const included = draft?.included ?? !item.excluded;
    const price = draft?.price ?? item.estimatedPrice;
    // Возвращаемой со склада позиции пустая цена законна: сервер оставит цену автора.
    const priced = !(draft?.inStock ?? item.inStock) && !(awaitsStockRelease(item, draft) && price === '');
    return included && (
      !isValidItemNumber(draft?.quantity ?? item.approvedQuantity ?? item.quantity)
      || (!isTriage && priced && !isValidItemNumber(price))
    );
  });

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
    if (hasInvalidItems) {
      toast.error('Введите корректные количество и цену');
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
            quantity: items[item.id as number]?.included === false
              ? undefined
              : normalizeItemNumber(items[item.id as number]?.quantity ?? item.approvedQuantity ?? item.quantity),
          })),
      },
      successMessage,
    );
  }, [assignedCount, assignments, assignableStages.length, decideTriage, hasInvalidItems, isFinalDecision, items, purchase]);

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
    if (hasInvalidItems) {
      toast.error('Введите корректные количество и цену');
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
          ? purchase.items.flatMap((item) => {
            if (item.id == null) {
              return [];
            }
            const draft = items[item.id];
            const included = draft?.included ?? !item.excluded;
            const inStock = draft?.inStock ?? item.inStock;
            const price = draft?.price ?? item.estimatedPrice;
            const releasing = awaitsStockRelease(item, draft);
            // Снятую позицию не проверяем — и числа её не шлём, как на разборе.
            return [{
              id: item.id,
              included,
              inStock,
              quantity: included
                ? normalizeItemNumber(draft?.quantity ?? item.approvedQuantity ?? item.quantity)
                : undefined,
              // Пустая цена у возвращаемой со склада позиции — оставить цену автора.
              estimatedPrice: included && !inStock && !(releasing && price === '')
                ? normalizeItemNumber(price)
                : undefined,
              // Раскладка не примет счёт и договор складской позиции — они едут с решением.
              ...(releasing && draft?.invoiceFileId !== undefined ? { invoiceFileId: draft.invoiceFileId } : {}),
              ...(releasing && draft?.contractId !== undefined ? { contractId: draft.contractId } : {}),
            }];
          })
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
  }, [dispatch, editsLines, files, finish, hasInvalidItems, isTriage, items, myStage, myTask, purchase]);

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
    const single = assignableStages.some(
      (stage) => stage.id === stageId && stage.candidateRoleCode === 'PROFILE_DEPUTY',
    );
    setAssignments((current) => {
      const forStage = current[stageId] ?? [];

      return {
        ...current,
        [stageId]: single
          ? [userId]
          : forStage.includes(userId)
            ? forStage.filter((id) => id !== userId)
            : [...forStage, userId],
      };
    });
  }, [assignableStages]);

  const contractFiles = purchase?.files.filter((file) => file.type.value === 'CONTRACT') ?? [];
  const needsContractReview = !isTriage && myTask?.contractReview != null && (purchase?.actions.canApproveTask ?? false);
  const contractReviewPassed = myTask?.contractReviewPassed === true;
  const requiredFileType = !isTriage ? myTask?.requiresFileType ?? null : null;
  const requiredFileLabel = PURCHASE_FILE_TYPE_CHOICES.find(
    (choice) => choice.value === requiredFileType,
  )?.label;
  // Счета грузятся сразу и выбираются в строке — у них свой блок и своя проверка.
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
  const bindingGaps = isInvoiceStep && purchase ? purchaseBindingGaps(purchase, items) : null;
  const hasRequiredFile = isInvoiceStep
    ? bindingGaps == null
    : requiredFileType == null
      || files.length > 0
      || (purchase?.files.some((file) => file.type.value === requiredFileType) ?? false)
      || (isContractStep && (purchase?.contracts?.length ?? 0) > 0);
  const deputyReady = !isTriage || isFinalDecision || assignableStages
    .filter((stage) => stage.candidateRoleCode === 'PROFILE_DEPUTY')
    .every((stage) => (assignments[stage.id] ?? []).length === 1);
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

                    <Items
                      purchase={purchase}
                      items={items}
                      setItems={setItems}
                      isTriage={isTriage}
                      isSaving={isSaving}
                      editsLines={editsLines}
                      showBindings={showBindings}
                      bindings={bindings}
                    />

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

                  <aside className="max-w-full space-y-4 overflow-hidden md:border-l md:pl-4">
                    {isTriage ? (
                      <TriageStep
                        isFinalDecision={isFinalDecision}
                        stages={assignableStages}
                        assignments={assignments}
                        isSaving={isSaving}
                        routeName={purchase.route.name}
                        poolFor={poolFor}
                        onToggle={toggleApprover}
                      />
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
                      <ContractFileStep
                        isContractStep={isContractStep}
                        requiredFileLabel={requiredFileLabel}
                        requiredFileType={requiredFileType}
                        savedContracts={savedContracts}
                        linkedContracts={linkedContracts}
                        pendingFiles={files}
                        isSaving={isSaving}
                        hasRequiredFile={hasRequiredFile}
                        onPreview={setPreviewFile}
                        onDetach={(contractId, name) => void handleDetachContract(contractId, name)}
                        onRemoveSaved={(file) => void handleRemoveContract(file)}
                        onRemovePending={(file) => setFiles((current) => current.filter((item) => item !== file))}
                        onPickExisting={() => setPickerOpen(true)}
                        onAddFiles={(added) => setFiles((current) => [...current, ...added])}
                      />
                    ) : null}

                    {needsContractReview && myTask?.contractReview != null ? (
                      <ContractReviewStep
                        review={myTask.contractReview}
                        passed={contractReviewPassed}
                        files={contractFiles}
                        reviewedIds={myTask.contractReviewedFileIds}
                        isSaving={isSaving}
                        onEdit={(fileId) => {
                          onOpenChange(false);
                          router.push(`/purchases/${purchase.id}/files/${fileId}/edit`);
                        }}
                      />
                    ) : null}
                    {(isTriage || purchase.actions.canApproveTask) ? (
                      <Button
                        fullWidth
                        variant="primary"
                        isDisabled={!hasIncluded || !deputyReady || !hasRequiredFile || bindings.isBusy || (needsContractReview && !contractReviewPassed)}
                        isPending={isSaving}
                        onPress={() => void (isTriage ? handleSend() : handleApproveTask())}
                      >
                        {primaryLabel}
                      </Button>
                    ) : null}
                    {editsLines && !hasIncluded ? (
                      <p className="text-danger text-xs">
                        {isTriage
                          ? 'Все позиции сняты — это отказ, оформите его кнопкой отказа.'
                          : 'Все позиции сняты — верните заявку на доработку.'}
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
        <ContractConfirmedPickerModal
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
