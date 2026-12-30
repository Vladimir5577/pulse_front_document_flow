'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { FilePreview } from '@/features/Purchases/PurchaseDetail/FilePreview';
import { WikiText } from '@/components/WikiText';
import { toast } from '@/components/Toast';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import {
  decidePurchaseTask,
  deletePurchaseFile,
  detachPurchaseContract,
  attachPurchaseContract,
  fetchPurchaseDecisionRequired,
  fetchPurchaseDecisionWindow,
  sendPurchaseTriage,
  syncPurchaseDetail,
  uploadPurchaseFiles,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprover,
  PurchaseDecisionEntry,
  PurchaseDetail,
  PurchaseFile,
  PurchaseTriagePayload,
} from '@/types/features/purchases';

import { PURCHASE_FILE_TYPE_CHOICES } from '../../constants';
import { nextStagePurpose, purchaseDecisionActionLabel } from '../../utils/utils';
import {
  PurchaseBindingDocuments,
  purchaseBindingGaps,
  purchaseNothingToBuy,
  usePurchaseBindings,
} from './BindingDocuments';
import { ContractConfirmedPickerModal } from '../ContractConfirmedPickerModal';
import { ContractFileStep } from './ContractFileStep';
import { ContractReviewStep } from './ContractReviewStep';
import { Items, useItemDraft } from './Items';
import { TriageStep } from './TriageStep';

interface PurchaseDecisionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  queue: (PurchaseDecisionEntry | PurchaseDetail)[];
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
  const [pickerPurchaseId, setPickerPurchaseId] = useState<number | null>(null);
  const [cursor, setCursor] = useState<{ id: number; index: number } | null>(null);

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
    setCursor(null);
  }, [initialPurchaseId, isOpen]);

  const selectedId = cursor?.id ?? initialPurchaseId;
  const found = queue.findIndex((item) => item.id === selectedId);
  const index = found >= 0 ? found : Math.max(0, Math.min(cursor?.index ?? 0, queue.length - 1));
  const indexFailed = useAppSelector((state) => state.purchases.decisionQueueError);
  const entry = queue[index];
  const cards = useAppSelector((state) => state.purchases.decisionWindow);
  const [windowResult, setWindowResult] = useState<{ ids: number[]; failed: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const start = Math.floor(index / 5) * 5;
  const ids = useMemo(() => queue.slice(start, start + 5)
    .filter((item) => 'pay' in item)
    .map((item) => item.id), [queue, start]);
  const needsWindow = isOpen && !indexFailed && !isLoading && entry && 'pay' in entry;
  useEffect(() => {
    if (!needsWindow) return;
    const controller = new AbortController();
    const finish = (failed: boolean) => {
      if (!controller.signal.aborted) setWindowResult({ ids, failed });
    };
    void dispatch(fetchPurchaseDecisionWindow(ids, controller.signal)).then(() => finish(false), () => finish(true));
    return () => controller.abort();
  }, [dispatch, ids, needsWindow, retry]);

  const draftPurchase = entry && !('pay' in entry) ? entry : cards.find((item) => item.id === entry?.id);
  const failed = needsWindow && windowResult?.ids === ids && windowResult.failed;
  const purchase = isLoading || indexFailed || failed || (needsWindow && windowResult?.ids !== ids) ? undefined : draftPurchase;

  useEffect(() => {
    if (!isOpen || isLoading || !purchase || (!cursor && initialPurchaseId != null && found < 0)) return;
    if (cursor?.id !== purchase.id || cursor.index !== index) {
      setCursor({ id: purchase.id, index });
    }
  }, [cursor, found, index, initialPurchaseId, isLoading, isOpen, purchase]);

  const myTask = purchase?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === purchase.actions.activeTaskId);
  const myStage = purchase?.stages.find((stage) =>
    stage.tasks.some((task) => task.id === purchase.actions.activeTaskId),
  );
  const isTriage = myStage?.purpose.value === 'TRIAGE';
  /** Состав правят директор на разборе и отдел закупок в том же окне решения. */
  const editsLines = isTriage || myTask?.approverRole?.value === 'PURCHASE_DEPARTMENT';
  const { items, setItems, hasIncluded } = useItemDraft(
    draftPurchase,
    isOpen,
    editsLines || myStage?.allowsExclude === true,
  );

  const purchaseId = draftPurchase?.id;
  useEffect(() => {
    setAssignments({});
    setFiles([]);
    setPreviewFile(null);
    setPickerPurchaseId(null);
  }, [purchaseId, isOpen]);

  const bindings = usePurchaseBindings(purchaseId);

  useEffect(() => {
    if (isOpen && !isLoading && !indexFailed && queue.length === 0) {
      onOpenChange(false);
      toast.success('Заявок на решение больше нет');
    }
  }, [indexFailed, isLoading, isOpen, onOpenChange, queue.length]);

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
            inStock: myStage?.allowsInStock === true
              ? (items[item.id as number]?.inStock ?? item.inStock)
              : undefined,
          })),
      },
      successMessage,
    );
  }, [assignedCount, assignments, assignableStages.length, decideTriage, isFinalDecision, items, myStage?.allowsInStock, purchase]);

  const handleAttachContract = useCallback(async (contractId: number) => {
    if (!purchase) {
      return;
    }
    setSaving(true);
    try {
      await dispatch(attachPurchaseContract(purchase.id, contractId));
      setPickerPurchaseId(null);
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
      const type = myTask?.requiresFileType ?? 'OTHER';
      await dispatch(uploadPurchaseFiles(purchase.id, files.map(file => ({ file, type }))));
      await dispatch(decidePurchaseTask(
        purchase.id,
        purchase.actions.activeTaskId,
        'approve',
        undefined,
        !isTriage && (editsLines || myStage?.allowsExclude === true || myStage?.allowsInStock === true)
          ? purchase.items.flatMap((item) => (
            item.id == null
              ? []
              : [{
                id: item.id,
                included: items[item.id]?.included ?? !item.excluded,
                inStock: items[item.id]?.inStock ?? item.inStock,
                quantity: items[item.id]?.quantity,
                estimatedPrice: items[item.id]?.price,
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
      await dispatch(uploadPurchaseFiles(purchase.id, result.files.map(file => ({ file, type: 'OTHER' }))));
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
      await dispatch(uploadPurchaseFiles(purchase.id, result.files.map(file => ({ file, type: 'OTHER' }))));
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
  const nothingToBuy = purchase != null && purchaseNothingToBuy(purchase, items);
  const marksEditable = myStage?.allowsExclude === true || myStage?.allowsInStock === true;
  const needsContractReview = !isTriage
    && myTask?.contractReview != null
    && (purchase?.actions.canApproveTask ?? false)
    && !nothingToBuy;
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
  const hasRequiredFile = (isContractStep && nothingToBuy)
    || (isInvoiceStep
      ? bindingGaps == null
      : requiredFileType == null
        || files.length > 0
        || (purchase?.files.some((file) => file.type.value === requiredFileType) ?? false)
        || (isContractStep && (purchase?.contracts?.length ?? 0) > 0));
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
              {!indexFailed && queue.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    aria-label="Предыдущая заявка"
                    isDisabled={index <= 0 || isSaving}
                    onPress={() => setCursor({ id: queue[index - 1].id, index: index - 1 })}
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
                    onPress={() => setCursor({ id: queue[index + 1].id, index: index + 1 })}
                  >
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </Modal.Header>

            <Modal.Body>
              {indexFailed || failed ? (
                <div className="flex items-center justify-center gap-3 py-16" role="alert">
                  {indexFailed ? 'Не удалось загрузить очередь' : 'Не удалось загрузить заявку'}
                  <Button onPress={() => {
                    if (indexFailed) {
                      void dispatch(fetchPurchaseDecisionRequired({ foreground: true })).catch(() => {});
                    } else {
                      setWindowResult(null);
                      setRetry((value) => value + 1);
                    }
                  }}>Повторить</Button>
                </div>
              ) : isLoading || !purchase ? (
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
                      showExclude={myStage?.allowsExclude === true}
                      showInStock={myStage?.allowsInStock === true}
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
                        onPickExisting={() => setPickerPurchaseId(purchase.id)}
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
                        isDisabled={(!hasIncluded && !marksEditable) || !deputyReady || !hasRequiredFile || bindings.isBusy || (needsContractReview && !contractReviewPassed)}
                        isPending={isSaving}
                        onPress={() => void (isTriage ? handleSend() : handleApproveTask())}
                      >
                        {primaryLabel}
                      </Button>
                    ) : null}
                    {editsLines && !hasIncluded && !marksEditable ? (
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
      {isOpen && purchase && pickerPurchaseId === purchase.id ? (
        <ContractConfirmedPickerModal
          isOpen
          purchaseId={purchase.id}
          isDisabled={isSaving}
          onOpenChange={(open) => { if (!open) setPickerPurchaseId(null); }}
          onPick={(contractId) => void handleAttachContract(contractId)}
        />
      ) : null}
    </>
  );
}
