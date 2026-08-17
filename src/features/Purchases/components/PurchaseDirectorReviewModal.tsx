'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Checkbox, Input, Modal, Spinner, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePrompt } from '@/components/Dialog';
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
  const promptDialog = usePrompt();

  const [index, setIndex] = useState(0);
  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  const [selectedApprovers, setSelectedApprovers] = useState<number[]>([]);
  const [items, setItems] = useState<ItemDraft>({});
  const [isSaving, setSaving] = useState(false);

  const purchase = queue[index];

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

  // Заявка сменилась (решением или стрелками) — черновик начинается заново.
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

  useEffect(() => {
    if (index > 0 && index >= queue.length) {
      setIndex(queue.length - 1);
    }
  }, [index, queue.length]);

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
   * Автора заявки в согласанты не предлагаем: сервер его всё равно отбросит
   * («сам себе согласантом не бывает»), а директор бы этого не заметил —
   * галочка стоит, заявка ушла, согласанта нет.
   */
  const offeredApprovers = useMemo(
    () => approvers.filter((approver) => approver.user.id !== purchase?.createdBy?.id),
    [approvers, purchase?.createdBy?.id],
  );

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

    await decide(
      {
        action: 'send',
        approverIds: selectedApprovers,
        items: purchase.items
          .filter((item) => item.id != null)
          .map((item) => ({
            id: item.id as number,
            included: items[item.id as number]?.included ?? true,
            quantity: items[item.id as number]?.quantity,
          })),
      },
      selectedApprovers.length > 0
        ? 'Заявка отправлена согласантам'
        : 'Заявка отправлена в отдел закупок',
    );
  }, [decide, items, purchase, selectedApprovers]);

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

  const handleCancel = useCallback(
    () => decide({ action: 'cancel' }, 'Заявка отменена'),
    [decide],
  );

  const handleDefer = useCallback(
    () => decide({ action: 'defer' }, 'Заявка отложена — вернётся в конец очереди'),
    [decide],
  );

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
        <Modal.Dialog className="max-w-5xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {purchase ? `Закупка ${formatPurchaseNumber(purchase.id)}` : 'Разбор новых заявок'}
            </Modal.Heading>
            {queue.length > 0 ? (
              <span className="text-muted text-sm">
                {index + 1} из {queue.length}
              </span>
            ) : null}
          </Modal.Header>

          <Modal.Body>
            {isLoading || !purchase ? (
              <div className="flex justify-center py-16">
                <Spinner size="lg" color="accent" />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-[1fr_280px]">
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
                      variant="secondary"
                      isPending={isSaving}
                      onPress={() => void handleRejectReasoned()}
                    >
                      Мотивированный отказ
                    </Button>
                    <Button
                      variant="secondary"
                      isPending={isSaving}
                      onPress={() => void handleCancel()}
                    >
                      Отказ
                    </Button>
                    <Button variant="ghost" isPending={isSaving} onPress={() => void handleDefer()}>
                      Рассмотрю позже
                    </Button>
                  </div>

                  <div>
                    <h4 className="mb-2 text-sm font-semibold">Ответственные за закупку</h4>
                    {offeredApprovers.length === 0 ? (
                      <p className="text-muted text-xs">
                        {approvers.length === 0
                          ? 'Список пуст — заявка уйдёт сразу в отдел закупок.'
                          : 'Согласовать эту заявку некому: в списке только её автор.'}
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {offeredApprovers.map((approver) => (
                          <li key={approver.id}>
                            <label className="flex cursor-pointer items-start gap-2 text-sm">
                              <Checkbox
                                aria-label={approver.user.position
                                  ? `${approver.user.name}, ${approver.user.position}`
                                  : approver.user.name}
                                className="mt-0.5"
                                isSelected={
                                  approver.user.id != null
                                  && selectedApprovers.includes(approver.user.id)
                                }
                                isDisabled={isSaving}
                                onChange={() => toggleApprover(approver.user.id)}
                              >
                                <Checkbox.Content>
                                  <Checkbox.Control>
                                    <Checkbox.Indicator />
                                  </Checkbox.Control>
                                </Checkbox.Content>
                              </Checkbox>
                              <span className="min-w-0">
                                <span className="block truncate">{approver.user.name}</span>
                                {approver.user.position ? (
                                  <span className="text-muted block truncate text-xs">
                                    {approver.user.position}
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-muted mt-2 text-xs">
                      {selectedApprovers.length > 0
                        ? 'Заявку получат все отмеченные, ждём решения каждого.'
                        : 'Никто не отмечен — заявка уйдёт сразу в отдел закупок.'}
                    </p>
                  </div>

                  <Button
                    fullWidth
                    variant="primary"
                    isDisabled={!hasIncluded}
                    isPending={isSaving}
                    onPress={() => void handleSend()}
                  >
                    Отправить дальше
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

          <div className="flex items-center justify-between gap-2 px-6 py-4">
            <Button
              variant="ghost"
              isDisabled={index === 0 || isSaving}
              onPress={() => setIndex((current) => current - 1)}
            >
              <ArrowLeft className="size-4" />
              Предыдущая
            </Button>
            <Button
              variant="ghost"
              isDisabled={index >= queue.length - 1 || isSaving}
              onPress={() => setIndex((current) => current + 1)}
            >
              Следующая
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
