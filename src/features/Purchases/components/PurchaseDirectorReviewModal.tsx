'use client';

import { Button, Checkbox, Input, Modal, Spinner, Switch, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import { sendPurchaseDirectorDecision } from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprover,
  PurchaseDetail,
  PurchaseDirectorDecision,
} from '@/types/features/purchases';

import { formatPurchaseAmount, formatPurchaseNumber } from '../utils';

interface PurchaseDirectorReviewModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Очередь на разбор — карточки целиком, отдаёт /director-queue. */
  queue: PurchaseDetail[];
  isLoading: boolean;
  /** Заявка получила решение и уходит из очереди. */
  onDecided: (purchaseId: number) => void;
}

/** Правки состава: галочка и количество по каждой позиции. */
type ItemDraft = Record<number, { included: boolean; quantity: string }>;

const buildDraft = (purchase: PurchaseDetail | undefined): ItemDraft => {
  const draft: ItemDraft = {};
  for (const item of purchase?.items ?? []) {
    if (item.id != null) {
      // Все позиции отмечены по умолчанию: разбор — это «согласовать как просят,
      // если не возражаю», а не сбор заявки заново.
      draft[item.id] = { included: !item.excluded, quantity: item.approvedQuantity ?? item.quantity };
    }
  }

  return draft;
};

/** «10.000» в поле ввода читается как ошибка — незначащие нули убираем. */
const trimZeros = (value: string): string =>
  value.includes('.') ? value.replace(/\.?0+$/, '') : value;

export function PurchaseDirectorReviewModal({
  isOpen,
  onOpenChange,
  queue,
  isLoading,
  onDecided,
}: PurchaseDirectorReviewModalProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  const [selectedApprovers, setSelectedApprovers] = useState<number[]>([]);
  const [items, setItems] = useState<ItemDraft>({});
  const [isSaving, setSaving] = useState(false);

  const purchase = queue[0];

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

  // Заявка сменилась решением — черновик начинается заново.
  useEffect(() => {
    setItems(buildDraft(purchase));
    setSelectedApprovers([]);
  }, [purchase]);

  // Очередь кончилась под нами: последняя заявка получила решение.
  useEffect(() => {
    if (isOpen && !isLoading && queue.length === 0) {
      onOpenChange(false);
      toast.success('Новых заявок больше нет');
    }
  }, [isLoading, isOpen, onOpenChange, queue.length]);

  /** Сумма по отмеченным позициям и введённому количеству — считаем на лету. */
  const draftAmount = useMemo(() => {
    if (!purchase) {
      return 0;
    }

    return purchase.items.reduce((sum, item) => {
      const draft = item.id != null ? items[item.id] : undefined;
      if (!draft || !draft.included) {
        return sum;
      }
      const quantity = Number(draft.quantity.replace(',', '.'));

      return Number.isFinite(quantity) ? sum + quantity * Number(item.estimatedPrice) : sum;
    }, 0);
  }, [items, purchase]);

  const hasIncluded = Object.values(items).some((item) => item.included);

  /**
   * Итоговое решение директора — его второй шаг в маршруте, он стоит позже
   * отдела закупок. Замов на нём уже не назначить: их позиция позади, и сервер
   * такое назначение отклонит. Правка состава остаётся: последнее слово по
   * сумме за директором.
   *
   * Сравниваем с позицией шага ресёрча, а не с номером шага и не с ролью на нём:
   * номера зависят от маршрута, роль могут переименовать или поменять, а
   * «после того, кто ищет поставщика» — это назначение шага.
   */
  const isFinalDecision = useMemo(() => {
    if (!purchase) {
      return false;
    }
    const activeStep = purchase.steps.find((step) => step.id === purchase.actions.activeStepId);
    if (!activeStep) {
      return false;
    }
    const sourcingPositions = purchase.steps
      .filter((step) => step.purpose.value === 'SOURCING')
      .map((step) => step.position);

    return sourcingPositions.length > 0
      && activeStep.position > Math.min(...sourcingPositions);
  }, [purchase]);

  /**
   * Кого предлагаем в замы: носителей роли профильного зама, кроме автора.
   *
   * Роль — потому что подписывать по готовым документам должны те, кому это
   * поручили в админке, а не любой участник закупок; сервер отметку остальных
   * отклонит. Автор — потому что сам себе согласантом человек не бывает, и
   * сервер его тоже отбросит, но молча: галочка стоит, заявка ушла, согласанта
   * нет. Обе причины лучше показать отсутствием строки, чем ошибкой после.
   */
  const deputies = useMemo(
    () => approvers.filter((approver) => approver.roles.some((role) => role.code === 'PROFILE_DEPUTY')),
    [approvers],
  );

  const offeredApprovers = useMemo(
    () => deputies.filter((approver) => approver.user.id !== purchase?.createdBy?.id),
    [deputies, purchase?.createdBy?.id],
  );

  /**
   * Есть ли в маршруте слот под замов. Спрашиваем бэк: при подаче слот не
   * становится шагом (подписантов ещё нет), поэтому по шагам заявки его не
   * видно, а маршрут настраивается в админке — слота может и не быть.
   */
  const canAssignApprovers = purchase?.actions.canAssignApprovers ?? false;

  const decide = useCallback(
    async (payload: PurchaseDirectorDecision, successMessage: string) => {
      if (!purchase) {
        return;
      }

      setSaving(true);
      try {
        await dispatch(sendPurchaseDirectorDecision(purchase.id, payload));
        toast.success(successMessage);
        onDecided(purchase.id);
      } catch {
        // apiFetch показывает toast
      } finally {
        setSaving(false);
      }
    },
    [dispatch, onDecided, purchase],
  );

  const handleSend = useCallback(async () => {
    if (!purchase) {
      return;
    }

    // После первичного решения заявка всегда идёт в отдел закупок — замы
    // подписывают позже, по готовым документам. С итогового шага — финдиректору.
    const assigned = canAssignApprovers ? selectedApprovers : [];
    const successMessage = isFinalDecision
      ? 'Заявка согласована — ушла финансовому директору'
      : assigned.length > 0
        ? 'Заявка отправлена в отдел закупок, замы назначены'
        : 'Заявка отправлена в отдел закупок';

    await decide(
      {
        action: 'send',
        approverIds: assigned,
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
  }, [canAssignApprovers, decide, isFinalDecision, items, purchase, selectedApprovers]);

  const handleRejectReasoned = useCallback(async () => {
    const reason = await promptDialog({
      title: 'Мотивированный отказ',
      label: 'Причина',
      placeholder: 'Что не так с заявкой и что исправить',
      confirmLabel: 'Вернуть на доработку',
      required: true,
    });
    if (reason) {
      await decide({ action: 'reject', reason }, 'Заявка возвращена автору на доработку');
    }
  }, [decide, promptDialog]);

  const handleCancel = useCallback(async () => {
    const ok = await confirmDialog({ title: 'Вы уверены?', confirmLabel: 'Отказ', danger: true });
    if (ok) {
      await decide({ action: 'cancel' }, 'Заявка отменена');
    }
  }, [confirmDialog, decide]);

  const toggleApprover = useCallback((userId: number | null) => {
    if (userId == null) {
      return;
    }
    setSelectedApprovers((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }, []);

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="center">
        <Modal.Dialog className="max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {purchase ? `Закупка ${formatPurchaseNumber(purchase.id)}` : 'Разбор новых заявок'}
            </Modal.Heading>
            {queue.length > 0 ? (
              <span className="text-muted text-sm">
                {queue.length} в очереди
              </span>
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
                    <h3 className="text-lg font-semibold">{purchase.title}</h3>
                    <p className="text-muted mt-1 text-xs">
                      {purchase.createdBy?.name ?? '—'}
                      {purchase.organization.path ? ` · ${purchase.organization.path}` : ''}
                    </p>
                  </div>

                  {purchase.description ? (
                    <p className="text-sm whitespace-pre-wrap">{purchase.description}</p>
                  ) : (
                    <p className="text-muted text-sm">Описание не заполнено.</p>
                  )}

                  <ul className="divide-default-200 divide-y">
                    {purchase.items.map((item) => {
                      const draft = item.id != null ? items[item.id] : undefined;
                      const included = draft?.included ?? true;

                      return (
                        <li key={item.id ?? item.name} className="flex items-center gap-3 py-2">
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
                                },
                              }))}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                            </Checkbox.Content>
                          </Checkbox>

                          <span
                            className={`min-w-0 flex-1 truncate text-sm ${included ? '' : 'text-muted line-through'}`}
                          >
                            {item.name}
                          </span>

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
                                  },
                                }))}
                            />
                          </TextField>
                          <span className="text-muted w-12 text-xs">{item.unit}</span>
                          <span className="w-28 text-right text-sm">
                            {formatPurchaseAmount(Number(item.estimatedPrice))}
                          </span>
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
                    <Button
                      fullWidth
                      variant="primary"
                      className="!bg-warning !text-white hover:!bg-warning/90"
                      isPending={isSaving}
                      onPress={() => void handleRejectReasoned()}
                    >
                      Мотивированный отказ
                    </Button>
                    <Button
                      fullWidth
                      variant="danger"
                      isPending={isSaving}
                      onPress={() => void handleCancel()}
                    >
                      Отказ
                    </Button>
                  </div>

                  {/* На итоговом решении замов уже не назначить — они подписали раньше */}
                  {isFinalDecision ? (
                    <p className="text-muted text-xs">
                      Итоговое решение: пакет документов собран и подписан. После
                      согласования заявка уйдёт финансовому директору на оплату.
                    </p>
                  ) : !canAssignApprovers ? (
                    /* В маршруте нет слота под замов: назначать некуда, и
                       предлагать отметить людей нельзя — сервер их не примет. */
                    <p className="text-muted text-xs">
                      Профильные замы в этом маршруте не предусмотрены — заявку подпишут
                      только те, кто стоит в его шагах. Слот под замов добавляется в
                      маршруте согласования.
                    </p>
                  ) : (
                    <div>
                      <h4 className="text-foreground mb-2 text-sm font-semibold">Профильные замы</h4>
                      {offeredApprovers.length === 0 ? (
                        <p className="text-muted text-xs">
                          {deputies.length === 0
                            ? 'Профильных замов пока нет: роль выдаётся на экране участников закупок.'
                            : 'Отметить некого: единственный зам — автор заявки.'}
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2">
                          {offeredApprovers.map((approver) => (
                            <li key={approver.id}>
                              <Switch
                                className="w-full"
                                isSelected={
                                  approver.user.id != null
                                  && selectedApprovers.includes(approver.user.id)
                                }
                                isDisabled={isSaving}
                                onChange={() => toggleApprover(approver.user.id)}
                              >
                                <Switch.Content className="w-full flex-row items-center gap-3">
                                  <Switch.Control>
                                    <Switch.Thumb />
                                  </Switch.Control>
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm text-foreground">{approver.user.name}</span>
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
                      {/* Замы стоят в маршруте после закупок: ответственными они
                          становятся сразу, а подписывают уже готовые документы */}
                      <p className="text-muted mt-2 text-xs">
                        {selectedApprovers.length > 0
                          ? 'Отмеченные становятся ответственными сразу, подпишут после отдела закупок.'
                          : 'Никто не отмечен — заявку подпишут только те, кто стоит в шагах маршрута.'}
                      </p>
                    </div>
                  )}

                  <Button
                    fullWidth
                    variant="primary"
                    isDisabled={!hasIncluded}
                    isPending={isSaving}
                    onPress={() => void handleSend()}
                  >
                    {isFinalDecision ? 'Согласовать' : 'Отправить в отдел закупок'}
                  </Button>
                  {!hasIncluded ? (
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
