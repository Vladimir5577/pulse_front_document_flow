'use client';

import { ArrowLeft, ArrowRight, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Checkbox, Input, ListBox, Modal, Select, Spinner, Switch, TextField } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { useConfirm, usePrompt } from '@/components/Dialog';
import { WikiText } from '@/components/WikiText';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import {
  changePurchaseRoute,
  decidePurchaseTask,
  sendPurchaseTriage,
  transitionPurchase,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprover,
  PurchaseDetail,
  PurchaseTriagePayload,
} from '@/types/features/purchases';

import { PURCHASE_FILE_TYPE_CHOICES } from '../constants';
import { formatPurchaseAmount, nextStagePurpose, purchaseDecisionActionLabel } from '../utils';
import { InformationHint } from '../components/InformationHint';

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
  /**
   * Заявка изменилась, но осталась в очереди: сменили маршрут. Карточка нужна
   * свежая — от маршрута зависит, куда назначать согласантов.
   */
  onPurchaseUpdated: (purchase: PurchaseDetail) => void;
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
        price: item.estimatedPrice,
      };
    }
  }

  return draft;
};

const trimZeros = (value: string): string =>
  value.includes('.') ? value.replace(/\.?0+$/, '') : value;

export function PurchaseDecisionModal({
  isOpen,
  onOpenChange,
  queue,
  isLoading,
  initialPurchaseId = null,
  onDecided,
  onPurchaseUpdated,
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
  const isTriage = purchase?.actions.canChangeRoute === true;

  useEffect(() => {
    setItems(buildDraft(purchase));
    setAssignments({});
    setFiles([]);
  }, [purchase]);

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
      const price = Number((draft?.price ?? item.estimatedPrice).replace(',', '.'));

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

  const canAssignApprovers = assignableStages.length > 0;
  const assignedCount = Object.values(assignments).reduce((sum, ids) => sum + ids.length, 0);
  const myTask = purchase?.stages
    .flatMap((stage) => stage.tasks)
    .find((task) => task.id === purchase.actions.activeTaskId);
  const myStage = purchase?.stages.find((stage) =>
    stage.tasks.some((task) => task.id === purchase.actions.activeTaskId),
  );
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
        assignments: canAssignApprovers ? assignments : {},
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
  }, [assignedCount, assignments, canAssignApprovers, decideTriage, isFinalDecision, items, purchase]);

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
  }, [dispatch, editsLines, files, finish, isTriage, items, myStage, myTask?.approverRole?.value, myTask?.requiresFileType, purchase]);

  const handleRouteChange = useCallback(
    async (templateId: number) => {
      if (!purchase) {
        return;
      }

      setSaving(true);
      try {
        const updated = await dispatch(changePurchaseRoute(purchase.id, templateId));
        setAssignments({});
        onPurchaseUpdated(updated);
        toast.success('Маршрут заявки изменён');
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, onPurchaseUpdated, purchase],
  );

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
        await dispatch(uploadPurchaseFile(purchase.id, file, myTask?.requiresFileType ?? 'OTHER'));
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
  }, [dispatch, finish, isTriage, myTask?.requiresFileType, promptDialog, purchase]);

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
        await dispatch(uploadPurchaseFile(purchase.id, file, myTask?.requiresFileType ?? 'OTHER'));
      }
      await dispatch(decidePurchaseTask(purchase.id, purchase.actions.activeTaskId, 'return', result.value));
      finish(purchase.id, 'Заявка возвращена в отдел закупок');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, finish, myTask?.requiresFileType, promptDialog, purchase]);

  const handleCancel = useCallback(async () => {
    if (!purchase) {
      return;
    }

    const ok = await confirmDialog({ title: 'Вы уверены?', confirmLabel: 'Отказ', danger: true });
    if (!ok) {
      return;
    }

    if (isTriage) {
      await decideTriage({ action: 'cancel' }, 'Заявка отменена');
      return;
    }

    setSaving(true);
    try {
      await dispatch(transitionPurchase(purchase.id, 'cancel'));
      finish(purchase.id, 'Заявка отменена');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [confirmDialog, decideTriage, dispatch, finish, isTriage, purchase]);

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

  const contractFile = purchase?.files.find((file) => file.type.value === 'CONTRACT') ?? null;
  const needsContractReview = !isTriage && myTask?.contractReview != null && (purchase?.actions.canApproveTask ?? false);
  const contractReviewPassed = myTask?.contractReviewPassed === true;
  const requiredFileType = !isTriage ? myTask?.requiresFileType ?? null : null;
  const requiredFileLabel = PURCHASE_FILE_TYPE_CHOICES.find(
    (choice) => choice.value === requiredFileType,
  )?.label;
  const hasRequiredFile = requiredFileType == null
    || files.length > 0
    || (purchase?.files.some((file) => file.type.value === requiredFileType) ?? false);
  const primaryLabel = isTriage && !isFinalDecision
    ? 'Отправить дальше'
    : purchaseDecisionActionLabel(myStage?.purpose.value, myTask?.title, myTask?.assignmentType, myStage?.candidateRole?.label, myTask?.approverRole?.value, nextStagePurpose(purchase?.stages ?? [], myStage));

  return (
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
                        <li key={item.id ?? item.name} className="flex items-center gap-3 py-2">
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
                              isDisabled={isSaving}
                            >
                              <Input
                                inputMode="decimal"
                                value={trimZeros(draft?.price ?? item.estimatedPrice)}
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
                </section>

                <aside className="space-y-4 md:border-l md:pl-4">
                  <div className="flex flex-col gap-2">
                    {purchase.actions.canRejectTask ? (
                      <Button
                        fullWidth
                        variant="primary"
                        className="!bg-warning !text-white hover:!bg-warning/90"
                        isPending={isSaving}
                        onPress={() => void handleReject()}
                      >
                        {isTriage ? 'Мотивированный отказ' : 'Вернуть на доработку'}
                      </Button>
                    ) : null}
                    {purchase.actions.canReturnToSourcing ? (
                      <Button
                        fullWidth
                        variant="secondary"
                        isPending={isSaving}
                        onPress={() => void handleReturnToSourcing()}
                      >
                        Вернуть в отдел закупок
                      </Button>
                    ) : null}
                    {purchase.actions.canCancel && !purchase.actions.canDelete ? (
                      <Button
                        fullWidth
                        variant="danger"
                        isPending={isSaving}
                        onPress={() => void handleCancel()}
                      >
                        Отказ
                      </Button>
                    ) : null}
                  </div>

                  {purchase.actions.canChangeRoute && purchase.actions.routeOptions.length > 1 ? (
                    <div>
                      <h4 className="text-foreground mb-2 text-sm font-semibold">Маршрут</h4>
                      <Select
                        aria-label="Маршрут заявки"
                        className="w-full"
                        isDisabled={isSaving}
                        value={
                          purchase.route.templateId != null ? String(purchase.route.templateId) : ''
                        }
                        onChange={(next: Key | null) =>
                          next && void handleRouteChange(Number(next))}
                      >
                        <Select.Trigger>
                          <Select.Value />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox aria-label="Заготовки маршрутов">
                            {purchase.actions.routeOptions.map((option) => (
                              <ListBox.Item
                                key={option.id}
                                id={String(option.id)}
                                textValue={option.name}
                              >
                                {option.name}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select>
                      <p className="text-muted mt-1 text-xs">
                        Смена маршрута пересобирает шаги заявки заново.
                      </p>
                    </div>
                  ) : purchase.route.name ? (
                    <p className="text-muted text-xs">Маршрут: {purchase.route.name}</p>
                  ) : null}

                  {isTriage && isFinalDecision ? (
                    <p className="text-muted text-xs">
                      Итоговое решение: пакет документов собран и подписан. После
                      согласования заявка пойдёт дальше по маршруту.
                    </p>
                  ) : isTriage && !canAssignApprovers ? (
                    <p className="text-muted text-xs">
                      В этом маршруте нет шагов, куда назначают согласантов — заявку
                      подпишут только те, кто в нём прописан. Такой шаг добавляется на
                      экране маршрутов согласования.
                    </p>
                  ) : isTriage ? (
                    assignableStages.map((stage) => {
                      const pool = poolFor(stage.candidateRoleCode);
                      const selected = assignments[stage.id] ?? [];

                      return (
                        <div key={stage.id}>
                          <h4 className="text-foreground mb-2 text-sm font-semibold">{stage.title}</h4>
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
                        </div>
                      );
                    })
                  ) : null}

                  {requiredFileType != null && purchase.actions.canApproveTask ? (
                    <div className="flex flex-col gap-2">
                      <span className="text-muted text-xs">
                        Документ: {requiredFileLabel ?? requiredFileType}
                      </span>
                      {files.length > 0 ? (
                        <ul className="flex flex-col gap-1">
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
                      <AttachmentAddZone
                        disabled={isSaving}
                        variant="trigger"
                        onAttachmentAdd={(added) => setFiles((current) => [...current, ...added])}
                      >
                        <Button size="sm" variant="secondary" isDisabled={isSaving}>
                          Прикрепить файл
                        </Button>
                      </AttachmentAddZone>
                      {!hasRequiredFile ? (
                        <p className="text-danger text-xs">Без этого документа шаг не закрыть.</p>
                      ) : null}
                    </div>
                  ) : null}

                  {needsContractReview && !contractReviewPassed ? (
                    <p className="text-danger text-xs">
                      {myTask?.contractReview === 'ACCEPT'
                        ? 'Невозможно согласовать без утверждения рецензий'
                        : 'Невозможно согласовать без рецензирования договора'}
                    </p>
                  ) : null}
                  {needsContractReview ? (
                    <Button
                      fullWidth
                      variant={contractReviewPassed ? 'secondary' : 'primary'}
                      isDisabled={contractFile == null || isSaving}
                      onPress={() => {
                        if (!purchase || contractFile == null) {
                          return;
                        }
                        onOpenChange(false);
                        router.push(`/purchases/${purchase.id}/files/${contractFile.id}/edit`);
                      }}
                    >
                      {myTask?.contractReview === 'ACCEPT' ? 'Утвердить рецензии' : 'Рецензировать'}
                    </Button>
                  ) : null}
                  {(isTriage || purchase.actions.canApproveTask) ? (
                    <Button
                      fullWidth
                      variant="primary"
                      isDisabled={!hasIncluded || !hasRequiredFile || (needsContractReview && !contractReviewPassed)}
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
  );
}
