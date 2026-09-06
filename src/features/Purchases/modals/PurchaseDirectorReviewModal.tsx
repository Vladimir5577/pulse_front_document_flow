'use client';

import type { Key } from '@heroui/react';
import { Button, Checkbox, Input, ListBox, Modal, Select, Spinner, Switch, TextField } from '@heroui/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import { fetchPurchaseApprovers } from '@/redux/purchases/purchaseApproversThunk';
import { changePurchaseRoute, sendPurchaseTriage } from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseApprover,
  PurchaseDetail,
  PurchaseTriagePayload,
} from '@/types/features/purchases';

import { formatPurchaseAmount } from '../utils';
import { InformationHint } from '../components/InformationHint';

interface PurchaseDirectorReviewModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Очередь на разбор — карточки целиком, отдаёт /director-queue. */
  queue: PurchaseDetail[];
  /** Сколько всего ждёт разбора (очередь приходит страницей). */
  queueTotal: number;
  isLoading: boolean;
  /** Страница кончилась, а заявки ещё есть — догрузить следующую. */
  onReload: () => void;
  /** Заявка получила решение и уходит из очереди. */
  onDecided: (purchaseId: number) => void;
  /**
   * Заявка изменилась, но осталась в очереди: сменили маршрут. Карточка нужна
   * свежая — от маршрута зависит, куда назначать согласантов.
   */
  onPurchaseUpdated: (purchase: PurchaseDetail) => void;
}

/** Правки состава: галочка и количество по каждой позиции. */
type ItemDraft = Record<number, { included: boolean; quantity: string }>;

const buildDraft = (purchase: PurchaseDetail | undefined): ItemDraft => {
  const draft: ItemDraft = {};
  for (const item of purchase?.items ?? []) {
    if (item.id != null) {
      // Все позиции отмечены по умолчанию: разбор — это «согласовать как просят,
      // если не возражаю», а не сбор заявки заново.
      // Незначащие нули срезаем один раз здесь, а не при каждом рендере поля:
      // иначе ввод «10.» тут же схлопывался обратно в «10» (FE-48).
      draft[item.id] = {
        included: !item.excluded,
        quantity: trimZeros(item.approvedQuantity ?? item.quantity),
      };
    }
  }

  return draft;
};

/** «10.000» в поле ввода читается как ошибка — незначащие нули убираем. */
const trimZeros = (value: string): string =>
  value.includes('.') ? value.replace(/\.?0+$/, '') : value;

/**
 * Количество из поля ввода в виде, который понимает сервер: запятая как
 * десятичный разделитель встречается в русской раскладке, пробелы — при вставке.
 * Один помощник на сумму и на отправку (FE-03): раньше сумма считалась с
 * заменой запятой, а на сервер уходила строка как есть — и «1,5» превращалось
 * в отказ или в 0.
 */
const normalizeQuantity = (value: string): string => value.trim().replace(',', '.');

const isValidQuantity = (value: string): boolean => {
  const quantity = Number(normalizeQuantity(value));

  return Number.isFinite(quantity) && quantity > 0;
};

export function PurchaseDirectorReviewModal({
  isOpen,
  onOpenChange,
  queue,
  queueTotal,
  isLoading,
  onReload,
  onDecided,
  onPurchaseUpdated,
}: PurchaseDirectorReviewModalProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();

  const [approvers, setApprovers] = useState<PurchaseApprover[]>([]);
  /** Кого вешаем на каждый динамический этап: stageId → id пользователей. */
  const [assignments, setAssignments] = useState<Record<number, number[]>>({});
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
    setAssignments({});
  }, [purchase]);

  // Страница очереди кончилась: если заявки ещё есть — догружаем следующую
  // (BE-25), иначе закрываем модалку.
  useEffect(() => {
    if (!isOpen || isLoading || queue.length > 0) {
      return;
    }
    if (queueTotal > 0) {
      onReload();
      return;
    }
    onOpenChange(false);
    toast.success('Новых заявок больше нет');
  }, [isLoading, isOpen, onOpenChange, onReload, queue.length, queueTotal]);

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
      const quantity = Number(normalizeQuantity(draft.quantity));

      return Number.isFinite(quantity) ? sum + quantity * Number(item.estimatedPrice) : sum;
    }, 0);
  }, [items, purchase]);

  const hasIncluded = Object.values(items).some((item) => item.included);
  /** Отправлять с «abc» или нулём в количестве нельзя — сервер вернёт ошибку по позиции. */
  const hasInvalidQuantity = Object.values(items).some(
    (item) => item.included && !isValidQuantity(item.quantity),
  );

  /**
   * Итоговое решение — разбор, стоящий позже ресёрча: пакет документов уже
   * собран. Правка состава остаётся, последнее слово по сумме за разбирающим.
   *
   * Сравниваем с позицией этапа ресёрча, а не с номером этапа и не с ролью на
   * нём: номера зависят от маршрута, роль могут переименовать, а «после того,
   * кто ищет поставщика» — это назначение этапа.
   */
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

  /**
   * Куда можно назначать людей. Список даёт бэк: динамические этапы задаются в
   * маршруте, и какая роль в каком этапе — свойство регламента, а не константа
   * фронта. Зашитого «профильные замы» здесь больше нет: этап может ждать
   * охрану, бухгалтерию или кого угодно ещё.
   */
  const assignableStages = useMemo(
    () => purchase?.actions.assignableStages ?? [],
    [purchase],
  );

  /**
   * Кого предлагать на этап: носителей роли, которую этап ждёт, кроме автора.
   *
   * Роль — потому что подписывать должны те, кому это поручили в админке, а не
   * любой участник закупок; сервер отметку остальных отклонит. Автор — потому
   * что сам себе согласантом человек не бывает, и сервер его тоже отбросит, но
   * молча. Обе причины лучше показать отсутствием строки, чем ошибкой после.
   */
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

  const decide = useCallback(
    async (payload: PurchaseTriagePayload, successMessage: string) => {
      if (!purchase) {
        return;
      }

      setSaving(true);
      try {
        await dispatch(sendPurchaseTriage(purchase.id, payload));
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
    if (!purchase || hasInvalidQuantity) {
      return;
    }

    const successMessage = isFinalDecision
      ? 'Заявка согласована и ушла дальше по маршруту'
      : assignedCount > 0
        ? 'Заявка отправлена дальше, согласанты назначены'
        : 'Заявка отправлена дальше по маршруту';

    await decide(
      {
        action: 'send',
        assignments: canAssignApprovers ? assignments : {},
        items: purchase.items
          .filter((item) => item.id != null)
          .map((item) => ({
            id: item.id as number,
            included: items[item.id as number]?.included ?? true,
            quantity: normalizeQuantity(items[item.id as number]?.quantity ?? item.quantity),
          })),
      },
      successMessage,
    );
  }, [
    assignedCount,
    assignments,
    canAssignApprovers,
    decide,
    hasInvalidQuantity,
    isFinalDecision,
    items,
    purchase,
  ]);

  /**
   * Сменить маршрут до отправки. Заявку это не двигает: разбор остаётся за
   * разбирающим, но этапы пересобираются — значит и список, куда назначать
   * людей, приходит новый.
   */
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

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="top">
        <Modal.Dialog className="max-w-7xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>
              {purchase ? `Заявка №${purchase.id}` : 'Разбор новых заявок'}
            </Modal.Heading>
            {queueTotal > 0 ? (
              <span className="text-muted text-sm">
                {queueTotal} в очереди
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
                                  quantity: current[item.id as number]?.quantity ?? trimZeros(item.quantity),
                                },
                              }))}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                            </Checkbox.Content>
                          </Checkbox>

                          <div className="flex min-w-0 flex-1 items-center gap-1">
                            <span
                              className={`min-w-0 truncate text-sm ${included ? 'text-foreground' : 'text-muted line-through'}`}
                            >
                              {item.name}
                            </span>
                            <InformationHint text={item.description?.trim() || 'Без описания'} />
                          </div>

                          <TextField
                            aria-label={`Количество «${item.name}»`}
                            className="w-24"
                            isDisabled={!included || isSaving}
                          >
                            <Input
                              inputMode="decimal"
                              value={draft?.quantity ?? trimZeros(item.quantity)}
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

                  {/* Маршрут заявки. Меняется только здесь, на разборе: дальше в
                      маршруте лежат чужие решения, и пересборка сожгла бы их. */}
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

                  {isFinalDecision ? (
                    <p className="text-muted text-xs">
                      Итоговое решение: пакет документов собран и подписан. После
                      согласования заявка пойдёт дальше по маршруту.
                    </p>
                  ) : !canAssignApprovers ? (
                    /* В маршруте нет шага под выбор людей: назначать некуда, и
                       предлагать отметить кого-то нельзя — сервер не примет. */
                    <p className="text-muted text-xs">
                      В этом маршруте нет шагов, куда назначают согласантов — заявку
                      подпишут только те, кто в нём прописан. Такой шаг добавляется на
                      экране маршрутов согласования.
                    </p>
                  ) : (
                    /* Шаг за шагом: маршрут может ждать людей в нескольких местах,
                       и отметка «трёх человек» без указания шага смысла не имеет. */
                    assignableStages.map((stage) => {
                      const pool = poolFor(stage.candidateRoleCode);
                      const selected = assignments[stage.id] ?? [];

                      return (
                        <div key={stage.id}>
                          <h4 className="text-foreground mb-2 text-sm font-semibold">{stage.title}</h4>
                          {pool.length === 0 ? (
                            <p className="text-muted text-xs">
                              Отметить некого: носителей нужной роли нет либо единственный
                              из них — автор заявки. Роли выдаются на экране участников.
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
                          {/* Никого не выбрали — шаг пропускается, а не вешает заявку */}
                          <p className="text-muted mt-2 text-xs">
                            {selected.length > 0
                              ? 'Отмеченные становятся ответственными сразу и подпишут на своём шаге.'
                              : 'Никто не отмечен — шаг будет пропущен.'}
                          </p>
                        </div>
                      );
                    })
                  )}

                  <Button
                    fullWidth
                    variant="primary"
                    isDisabled={!hasIncluded || hasInvalidQuantity}
                    isPending={isSaving}
                    onPress={() => void handleSend()}
                  >
                    {isFinalDecision ? 'Согласовать' : 'Отправить дальше'}
                  </Button>
                  {!hasIncluded ? (
                    <p className="text-danger text-xs">
                      Все позиции сняты — это отказ, оформите его кнопкой отказа.
                    </p>
                  ) : hasInvalidQuantity ? (
                    <p className="text-danger text-xs">
                      У отмеченных позиций количество должно быть числом больше нуля.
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
