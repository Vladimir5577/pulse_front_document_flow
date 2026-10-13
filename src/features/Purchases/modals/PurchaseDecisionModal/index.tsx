'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Modal, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
  fetchPurchaseDecisionPage,
  loadPurchaseDecisionCard,
  sendPurchaseTriage,
  syncPurchaseDetail,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import { purchaseDecisionCardChanged } from '@/redux/purchases/purchasesSlice';
import type {
  PurchaseApprover,
  PurchaseDecisionLane,
  PurchaseFile,
  PurchaseListItem,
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
import { Items, useItemDraft } from './Items';
import { TriageStep } from './TriageStep';

/** id по порядку показа: заявка открытия — первой и только на первой странице. */
function decisionIds(rows: PurchaseListItem[], page: number, focusId: number | null): number[] {
  const rest = rows.map((row) => row.id).filter((id) => id !== focusId);
  return focusId != null && page === 1 ? [focusId, ...rest] : rest;
}

/** Сколько строк очереди за раз. Очередь админа — десятки тысяч заявок, целиком её не грузим. */
const DECISION_PAGE_SIZE = 20;

interface PurchaseDecisionModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Полоса очереди директора; без неё — вся очередь. */
  lane?: PurchaseDecisionLane;
  /** Открыть сразу эту заявку; дальше — очередь по порядку. */
  initialPurchaseId?: number | null;
  /** Заявка получила решение и уходит из очереди. */
  onDecided: (purchaseId: number) => void;
}

export function PurchaseDecisionModal({
  isOpen,
  onOpenChange,
  lane,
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
  // Очередь страницами: строки текущей страницы, её номер и позиция в ней.
  // Заявка, на которой модалку открыли, идёт первой и из страниц выкидывается.
  const [rows, setRows] = useState<PurchaseListItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [index, setIndex] = useState(0);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [isPageLoading, setPageLoading] = useState(false);
  const [isPageLoaded, setPageLoaded] = useState(false);
  const [failedCardId, setFailedCardId] = useState<number | null>(null);
  // Заявка после решения осталась в очереди на том же месте (у админа на этапе ещё
  // чья-то задача) — id не сменился, карточку перечитываем по этому счётчику.
  const [cardReload, setCardReload] = useState(0);
  // Страница, где заявка открытия встретилась на своём месте: после неё позиции не сдвинуты.
  const [focusSeenPage, setFocusSeenPage] = useState<number | null>(null);
  const pageTicket = useRef(0);
  const card = useAppSelector((state) => state.purchases.decisionCard);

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

  const ids = useMemo(() => decisionIds(rows, page, focusId), [focusId, page, rows]);

  /**
   * Загрузить страницу очереди и встать на её первую, последнюю или ту же позицию.
   * «Ту же» — после решения: заявка ушла из очереди, на её место встала следующая.
   * Возвращает id заявки, на которой встали (null — не загрузилось или ответ устарел).
   */
  const loadPage = useCallback(
    async (pageNumber: number, at: 'first' | 'last' | number, focus: number | null): Promise<number | null> => {
      const ticket = ++pageTicket.current;
      setPageLoading(true);
      try {
        let target = pageNumber;
        let place = at;
        let data = await dispatch(fetchPurchaseDecisionPage(target, DECISION_PAGE_SIZE, lane));
        // Решили последнюю заявку на последней странице — страница опустела, встаём в конец предыдущей.
        while (data.items.length === 0 && target > 1 && ticket === pageTicket.current) {
          target -= 1;
          place = 'last';
          data = await dispatch(fetchPurchaseDecisionPage(target, DECISION_PAGE_SIZE, lane));
        }
        if (ticket !== pageTicket.current) {
          return null;
        }
        const pageIds = decisionIds(data.items, target, focus);
        const lastIndex = Math.max(0, pageIds.length - 1);
        const nextIndex = place === 'first' ? 0 : place === 'last' ? lastIndex : Math.min(place, lastIndex);
        setRows(data.items);
        setPage(target);
        setTotal(data.pagination.total_items);
        setIndex(nextIndex);
        setPageLoaded(true);
        if (focus != null && data.items.some((row) => row.id === focus)) {
          setFocusSeenPage(target);
        }
        return pageIds[nextIndex] ?? null;
      } catch {
        // apiFetch показывает toast
        return null;
      } finally {
        if (ticket === pageTicket.current) {
          setPageLoading(false);
        }
      }
    },
    [dispatch, lane],
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setFocusId(initialPurchaseId);
    setFocusSeenPage(null);
    setRows([]);
    setPage(1);
    setIndex(0);
    setPageLoaded(false);
    void loadPage(1, 'first', initialPurchaseId);
  }, [initialPurchaseId, isOpen, loadPage]);

  // Открытие начинается без карточки: старая от прошлого раза не мелькнёт. Только в
  // момент открытия — закрытая модалка соседнего экрана не должна сбросить открытую.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) {
      dispatch(purchaseDecisionCardChanged(null));
    }
    // Иначе при следующем открытии автозакрытие увидит пустую очередь прошлого раза.
    if (!isOpen) {
      setPageLoaded(false);
    }
    wasOpen.current = isOpen;
  }, [dispatch, isOpen]);

  const currentId = ids[index] ?? null;

  useEffect(() => {
    if (!isOpen || currentId == null) {
      return;
    }
    setFailedCardId(null);
    void dispatch(loadPurchaseDecisionCard(currentId)).catch(() => {
      setFailedCardId(currentId);
    });
  }, [cardReload, currentId, dispatch, isOpen]);

  const purchase = card != null && card.id === currentId ? card : undefined;
  const hasPrev = index > 0 || page > 1;
  const hasNext = index < ids.length - 1 || page * DECISION_PAGE_SIZE < total;
  // Заявка открытия стоит первой, а со своего места в очереди выкинута: до её родной
  // страницы включительно позиции сдвинуты на неё, после — уже нет.
  const focusShift = page > 1 && focusId != null && (focusSeenPage == null || focusSeenPage >= page) ? 1 : 0;
  const position = (page - 1) * DECISION_PAGE_SIZE + index + 1 + focusShift;
  const shownTotal = Math.max(total, ids.length);

  const goPrev = useCallback(() => {
    if (index > 0) {
      setIndex(index - 1);
    } else if (page > 1) {
      void loadPage(page - 1, 'last', focusId);
    }
  }, [focusId, index, loadPage, page]);

  const goNext = useCallback(() => {
    if (index < ids.length - 1) {
      setIndex(index + 1);
    } else if (page * DECISION_PAGE_SIZE < total) {
      void loadPage(page + 1, 'first', focusId);
    }
  }, [focusId, ids.length, index, loadPage, page, total]);
  const myTask = purchase?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === purchase.actions.activeTaskId);
  const myStage = purchase?.stages.find((stage) =>
    stage.tasks.some((task) => task.id === purchase.actions.activeTaskId),
  );
  const isTriage = myStage?.purpose.value === 'TRIAGE';
  const { items, setItems, hasIncluded } = useItemDraft(purchase, isOpen, isTriage);

  const purchaseId = purchase?.id;
  useEffect(() => {
    setAssignments({});
    setFiles([]);
    setPreviewFile(null);
  }, [purchaseId, isOpen]);

  const bindings = usePurchaseBindings(purchaseId);

  useEffect(() => {
    if (isOpen && isPageLoaded && !isPageLoading && ids.length === 0) {
      onOpenChange(false);
      toast.success('Заявок на решение больше нет');
    }
  }, [ids.length, isOpen, isPageLoaded, isPageLoading, onOpenChange]);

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
      // Заявка ушла из очереди: перечитываем ту же страницу, на её место встаёт следующая.
      // Решённую карточку убираем сразу: пока грузится страница, по ней не нажать второй раз.
      dispatch(purchaseDecisionCardChanged(null));
      const wasFocus = purchaseId === focusId;
      const focus = wasFocus ? null : focusId;
      setFocusId(focus);
      void loadPage(page, wasFocus ? 0 : index, focus).then((nextId) => {
        // id на месте не сменился (заявка осталась в очереди или страница не загрузилась) —
        // эффект карточки сам не сработает, перечитываем явно.
        if (nextId === purchaseId || nextId === null) {
          setCardReload((current) => current + 1);
        }
      });
    },
    [dispatch, focusId, index, loadPage, onDecided, page],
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
              {ids.length > 0 ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    aria-label="Предыдущая заявка"
                    isDisabled={!hasPrev || isSaving || isPageLoading}
                    onPress={goPrev}
                  >
                    <ArrowLeft className="size-4" />
                  </Button>
                  <span className="text-muted text-sm tabular-nums">
                    {Math.min(position, shownTotal)} из {shownTotal}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    aria-label="Следующая заявка"
                    isDisabled={!hasNext || isSaving || isPageLoading}
                    onPress={goNext}
                  >
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              ) : null}
            </Modal.Header>

            <Modal.Body>
              {failedCardId != null && failedCardId === currentId ? (
                <p className="text-danger py-16 text-center text-sm" role="alert">
                  Не удалось открыть заявку №{currentId}. Перейдите к следующей.
                </p>
              ) : !purchase ? (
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

                  <aside className="space-y-4 md:border-l md:pl-4">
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
