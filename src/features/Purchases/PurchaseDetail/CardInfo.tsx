'use client';

import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { WikiText } from '@/components/WikiText';
import { formatDate } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  classifyPurchase,
  decidePurchaseTask,
  deletePurchase,
  revokePurchaseTask,
  transitionPurchase,
  updatePurchaseSourcing,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail } from '@/types/features/purchases';

import { PurchaseStepper } from '../components/PurchaseStepper';
import { PURCHASE_LAW_CHOICES, PURCHASE_METHOD_CHOICES } from '../constants';
import { formatPurchaseAmount, isPurchaseOverdue, nextStagePurpose, purchaseDecisionActionLabel } from '../utils/utils';

interface CardInfoProps {
  detail: PurchaseDetail;
  purchaseId: number;
  actionLoading: boolean;
  onOpenDecision: () => void;
}

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** 1526 → «25 часов 26 минут». Ноль часов или ноль минут не пишем. */
function formatStageMinutes(total: number): string {
  const sign = total < 0 ? '-' : '';
  const abs = Math.abs(total);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  const parts: string[] = [];
  if (hours > 0) {
    parts.push(`${hours} ${plural(hours, 'час', 'часа', 'часов')}`);
  }
  if (minutes > 0 || hours === 0) {
    parts.push(`${minutes} ${plural(minutes, 'минута', 'минуты', 'минут')}`);
  }
  return sign + parts.join(' ');
}

export function CardInfo({ detail, purchaseId, actionLoading, onOpenDecision }: CardInfoProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const categories = useAppSelector((state) => state.purchases.categories);

  const [classifyDraft, setClassifyDraft] = useState({ categoryId: '', law: '', method: '' });
  const [classifySaving, setClassifySaving] = useState(false);
  /* Ресёрч: поставщик и реальные цены. Правит отдел закупок на своём этапе —
     до подписей бухгалтерии, юристов, замов и директора, потому что подписывают
     они именно эти цифры. Ключ в prices — id позиции. */
  const [sourcingDraft, setSourcingDraft] = useState<{
    supplier: string;
    prices: Record<number, string>;
  }>({ supplier: '', prices: {} });
  const [sourcingSaving, setSourcingSaving] = useState(false);

  useEffect(() => {
    if (detail.id !== purchaseId) {
      return;
    }
    setClassifyDraft({
      categoryId: detail.category ? String(detail.category.id) : '',
      // Закон по умолчанию 223-ФЗ: автор его не заполняет, а у заявок,
      // созданных до этого правила, поле пустое.
      law: detail.law?.value ?? 'FZ_223',
      method: detail.method?.value ?? '',
    });

    const prices: Record<number, string> = {};
    for (const item of detail.items) {
      if (item.id !== null) {
        prices[item.id] = String(Number(item.estimatedPrice));
      }
    }
    setSourcingDraft({ supplier: detail.supplier ?? '', prices });
  }, [detail, purchaseId]);

  /**
   * Задача, по которой я вправе решать прямо сейчас. Не «моя строка в списке
   * согласантов», а именно активная задача: до своей очереди кнопок нет.
   * Роль читается из самой задачи, поэтому проверка одна на все роли.
   */
  const myTask = useMemo(
    () =>
      detail.stages
        .flatMap((stage) => stage.tasks)
        .find((task) => task.id === detail.actions.activeTaskId) ?? null,
    [detail],
  );

  /** Этап моей задачи — от purpose зависит формулировка кнопки. */
  const myStage = useMemo(
    () => detail.stages.find((stage) => stage.tasks.some((task) => task.id === myTask?.id)) ?? null,
    [detail, myTask],
  );

  const runTransition = useCallback(
    async (action: Parameters<typeof transitionPurchase>[1], body?: Record<string, unknown>, successMessage?: string) => {
      try {
        await dispatch(transitionPurchase(purchaseId, action, body));
        if (successMessage) {
          toast.success(successMessage);
        }
      } catch {
        // apiFetch показывает toast
      }
    },
    [dispatch, purchaseId],
  );

  const handleSubmit = useCallback(async () => {
    const isFast = detail.createdAs.value === 'FAST';
    const ok = await confirmDialog({
      title: isFast ? 'Отправить заявку в отдел закупок?' : 'Отправить заявку на согласование?',
      confirmLabel: 'Отправить',
    });
    if (ok) {
      await runTransition(
        'submit',
        undefined,
        isFast ? 'Заявка отправлена в отдел закупок' : 'Заявка отправлена на согласование',
      );
    }
  }, [confirmDialog, detail.createdAs.value, runTransition]);

  /**
   * Отмена автором: пока разбор не решён или когда заявку вернули на доработку.
   * Директор отменяет из модалки разбора. Причина обязательна — её видно в истории.
   */
  const handleCancel = useCallback(async () => {
    const reason = await promptDialog({
      title: 'Отменить заявку?',
      label: 'Причина отмены (обязательно)',
      placeholder: 'Почему закупка больше не нужна?',
      confirmLabel: 'Отменить заявку',
      required: true,
      multiline: true,
    });
    if (!reason) return;

    await runTransition('cancel', { comment: reason }, 'Заявка отменена');
  }, [promptDialog, runTransition]);

  /**
   * Вернуть заявку на этап ресёрча. Отдельно от «вернуть на доработку»: те, кто
   * идёт после закупок, бракуют пакет документов, а не саму заявку — автор этих
   * документов не готовил и починить их не может.
   */
  const handleReturnToSourcing = useCallback(async () => {
    if (!myTask) return;
    const result = await promptDialog({
      title: 'Вернуть в отдел закупок',
      label: 'Что переделать (обязательно)',
      placeholder: 'Что не так с документами или ценами?',
      confirmLabel: 'Вернуть в закупки',
      required: true,
      multiline: true,
      attachFile: true,
    });
    if (!result) return;

    try {
      for (const file of result.files) {
        await dispatch(uploadPurchaseFile(purchaseId, file, 'OTHER'));
      }
      await dispatch(decidePurchaseTask(purchaseId, myTask.id, 'return', result.value));
      toast.success('Заявка возвращена в отдел закупок');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, myTask, promptDialog, purchaseId]);

  /**
   * Снять свою подпись — только собственную и только пока заявка не ушла в
   * исполнение; право на это отдаёт бэкенд в actions. Сгорают и все
   * согласования, полученные после.
   */
  const handleRevokeTask = useCallback(async () => {
    const taskId = detail.actions.revokableTaskId;
    if (taskId == null) return;

    const ok = await confirmDialog({
      title: 'Снять своё согласование?',
      message: 'Сгорят и все согласования, полученные после вашего. Участникам уйдут уведомления.',
      confirmLabel: 'Снять',
    });
    if (!ok) return;

    try {
      await dispatch(revokePurchaseTask(purchaseId, taskId));
      toast.success('Согласование снято');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, detail.actions.revokableTaskId, dispatch, purchaseId]);

  const handleClassifySave = useCallback(async () => {
    setClassifySaving(true);
    try {
      await dispatch(classifyPurchase(purchaseId, {
        categoryId: classifyDraft.categoryId ? Number(classifyDraft.categoryId) : null,
        law: classifyDraft.law || null,
        method: classifyDraft.method || null,
      }));
      toast.success('Классификация сохранена');
    } catch {
      // apiFetch показывает toast
    } finally {
      setClassifySaving(false);
    }
  }, [classifyDraft, dispatch, purchaseId]);

  /* Пустое поле цены — «не менял», а не «ноль»: отправив пустую строку, мы
     получили бы отказ сервера на позицию, которую никто не трогал. */
  const handleSourcingSave = useCallback(async () => {
    const prices = detail.items.flatMap((item) => {
      if (item.id === null) {
        return [];
      }
      const price = (sourcingDraft.prices[item.id] ?? '').trim().replace(',', '.');

      return price === '' ? [] : [{ id: item.id, estimatedPrice: price }];
    });

    setSourcingSaving(true);
    try {
      await dispatch(updatePurchaseSourcing(purchaseId, {
        supplier: sourcingDraft.supplier.trim() || null,
        items: prices,
      }));
      toast.success('Поставщик и цены сохранены');
    } catch {
      // apiFetch показывает toast
    } finally {
      setSourcingSaving(false);
    }
  }, [detail, dispatch, purchaseId, sourcingDraft]);

  const handleDelete = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Удалить черновик?',
      message: 'Черновик будет удалён безвозвратно.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchase(purchaseId));
      toast.success('Черновик удалён');
      router.push('/purchases');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId, router]);

  const { actions } = detail;
  const overdue = isPurchaseOverdue(detail.dueDate, detail.status.value);
  const stageMinutesLeft = detail.stages.find((stage) => stage.isActive)?.minutesLeft ?? null;

  return (
    <Widget className="w-full">
      <Widget.Content className="space-y-6 py-5">
        <PurchaseStepper stages={detail.stages} status={detail.status.value} />
        {stageMinutesLeft !== null ? (
          <p className={stageMinutesLeft < 0 ? 'text-danger text-sm font-medium' : 'text-sm'}>
            Времени до конца этапа: {formatStageMinutes(stageMinutesLeft)}
          </p>
        ) : null}

        <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <dt className="text-muted text-sm">Название</dt>
          <dd className="font-medium">{detail.title}</dd>

          <dt className="text-muted text-sm">Департамент</dt>
          <dd>{detail.organization.name ?? '—'}</dd>

          <dt className="text-muted text-sm">Заявитель</dt>
          <dd>{detail.createdBy?.name ?? '—'}</dd>

          {/*<dt className="text-muted text-sm">Исполнитель</dt>*/}
          {/*<dd>{detail.executor?.name ?? '—'}</dd>*/}

          {/* Результат ресёрча отдела закупок: автор поставщика не знает */}
          <dt className="text-muted text-sm">Поставщик</dt>
          <dd>{detail.supplier ?? '—'}</dd>

          <dt className="text-muted text-sm">Срок поставки</dt>
          <dd className={overdue ? 'text-danger font-medium' : ''}>
            {detail.dueDate ? formatDate(detail.dueDate) : '—'}
            {overdue ? ' (просрочено)' : ''}
          </dd>

          <dt className="text-muted text-sm">Сумма</dt>
          <dd className="text-base font-semibold">{formatPurchaseAmount(detail.totalAmount)}</dd>

          <dt className="text-muted text-sm">Категория</dt>
          <dd>{detail.category?.name ?? '—'}</dd>

          <dt className="text-muted text-sm">Закон</dt>
          <dd>{detail.law?.label ?? '—'}</dd>

          <dt className="text-muted text-sm">Способ закупки</dt>
          <dd>{detail.method?.label ?? '—'}</dd>

          {detail.description ? (
            <>
              <dt className="text-muted text-sm">Описание</dt>
              <dd className="whitespace-pre-wrap"><WikiText text={detail.description} /></dd>
            </>
          ) : null}

          {detail.technicalSpec ? (
            <>
              <dt className="text-muted text-sm">Техническое задание</dt>
              <dd className="whitespace-pre-wrap"><WikiText text={detail.technicalSpec} /></dd>
            </>
          ) : null}

        </dl>

        {actions.canClassify ? (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="text-sm font-medium">Классификация (заполняет отдел закупок)</div>
            <div className="grid gap-3 md:grid-cols-3">
              <Select
                className="w-full"
                value={classifyDraft.categoryId || null}
                onChange={(next: Key | null) =>
                  setClassifyDraft((prev) => ({ ...prev, categoryId: next ? String(next) : '' }))}
                aria-label="Категория"
              >
                <Label>Категория</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Категории">
                    <ListBox.Item id="" textValue="— Не выбрана —">
                      — Не выбрана —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {categories.map((category) => (
                      <ListBox.Item key={category.id} id={String(category.id)} textValue={category.name}>
                        {category.name}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <Select
                className="w-full"
                value={classifyDraft.law || null}
                onChange={(next: Key | null) =>
                  setClassifyDraft((prev) => ({ ...prev, law: next ? String(next) : '' }))}
                aria-label="Закон"
              >
                <Label>Закон</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Законы">
                    <ListBox.Item id="" textValue="— Не выбран —">
                      — Не выбран —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {PURCHASE_LAW_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              <Select
                className="w-full"
                value={classifyDraft.method || null}
                onChange={(next: Key | null) =>
                  setClassifyDraft((prev) => ({ ...prev, method: next ? String(next) : '' }))}
                aria-label="Способ закупки"
              >
                <Label>Способ закупки</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Способы закупки">
                    <ListBox.Item id="" textValue="— Не выбрана —">
                      — Не выбрана —
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                    {PURCHASE_METHOD_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </div>
            <Button size="sm" variant="secondary" isPending={classifySaving} onPress={() => void handleClassifySave()}>
              Сохранить классификацию
            </Button>
          </div>
        ) : null}

        {/* Ресёрч закупок. Правится только на их этапе: дальше эти цифры
            подписывают бухгалтерия, юристы, замы, директор и финдиректор. */}
        {actions.canEditSourcing ? (
          <div className="space-y-3 rounded-lg border p-4">
            <div className="text-sm font-medium">Поставщик и цены (заполняет отдел закупок)</div>
            <p className="text-muted text-xs">
              Меняется только пока заявка у вас: дальше по маршруту эти цифры подписывают.
            </p>

            <TextField className="max-w-md">
              <Label>Поставщик</Label>
              <Input
                value={sourcingDraft.supplier}
                onChange={(event) =>
                  setSourcingDraft((prev) => ({ ...prev, supplier: event.target.value }))}
                placeholder="У кого закупаем"
              />
            </TextField>

            <ul className="divide-default-200 divide-y">
              {detail.items.filter((item) => item.id !== null).map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                  <span className={`min-w-0 flex-1 truncate ${item.excluded ? 'text-muted line-through' : ''}`}>
                    {item.name}
                  </span>
                  <span className="text-muted shrink-0 text-xs">
                    {Number(item.approvedQuantity ?? item.quantity)}
                  </span>
                  <TextField aria-label={`Цена «${item.name}»`} className="w-32 shrink-0">
                    <Input
                      inputMode="decimal"
                      value={sourcingDraft.prices[item.id as number] ?? ''}
                      onChange={(event) =>
                        setSourcingDraft((prev) => ({
                          ...prev,
                          prices: { ...prev.prices, [item.id as number]: event.target.value },
                        }))}
                      placeholder="Цена за ед."
                    />
                  </TextField>
                </li>
              ))}
            </ul>

            <Button size="sm" variant="secondary" isPending={sourcingSaving} onPress={() => void handleSourcingSave()}>
              Сохранить поставщика и цены
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2 border-t pt-4">
          {actions.canSubmit ? (
            <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSubmit()}>
              {detail.createdAs.value === 'FAST' ? 'Отправить в отдел закупок' : 'Отправить на согласование'}
            </Button>
          ) : null}
          {/* Не моя очередь — говорим, кого ждём: иначе непонятно, почему нет кнопок */}
          {!actions.canApproveTask && detail.currentStage ? (
            <p className="text-muted w-full text-xs" role="status">
              Ждём: {detail.currentStage.labels.join(', ') || detail.currentStage.title}
            </p>
          ) : null}
          {/* Одна пара кнопок на всё: право даёт задача, а не статус и не роль.
              Этапы исполнения закрываются ей же — оплата и поставка стали
              задачами маршрута, и отдельных кнопок под статусы больше нет. */}
          {actions.canApproveTask && myTask ? (
            <Button variant="primary" size="sm" onPress={onOpenDecision}>
              {purchaseDecisionActionLabel(myStage?.purpose.value, myTask.title, myTask.assignmentType, myStage?.candidateRole?.label, myTask.approverRole?.value, nextStagePurpose(detail.stages, myStage))}
            </Button>
          ) : null}
          {actions.canRejectTask ? (
            <Button variant="secondary" size="sm" onPress={onOpenDecision}>
              Вернуть на доработку
            </Button>
          ) : null}
          {/* Возврат внутрь маршрута: заявка остаётся на согласовании, а
              переделывает документы отдел закупок, а не автор */}
          {actions.canReturnToSourcing ? (
            <Button variant="secondary" size="sm" isPending={actionLoading}
              onPress={() => void handleReturnToSourcing()}>
              Вернуть в отдел закупок
            </Button>
          ) : null}
          {actions.canRevokeTask ? (
            <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRevokeTask()}>
              Снять согласование
            </Button>
          ) : null}
          {actions.canEdit && detail.status.value !== 'REJECTED' ? (
            <Button variant="secondary" size="sm" onPress={() => router.push(`/purchases/${detail.id}/edit`)}>
              Редактировать
            </Button>
          ) : null}
          {actions.canDelete ? (
            <Button variant="secondary" size="sm" className="text-danger" onPress={() => void handleDelete()}>
              Удалить черновик
            </Button>
          ) : null}
          {actions.canCancel ? (
            <Button variant="secondary" size="sm" className="text-danger" isPending={actionLoading}
              onPress={() => void handleCancel()}>
              Отменить заявку
            </Button>
          ) : null}
        </div>
      </Widget.Content>
    </Widget>
  );
}
