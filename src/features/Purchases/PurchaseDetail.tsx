'use client';

import { ArrowDownToLine, Comment as CommentIcon, ArrowRight, Persons, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Label, ListBox, Select, Spinner, Switch, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { UserAssignDialog } from '@/features/Users/modals/UserAssignDialog';
import { downloadAuthedFile } from '@/lib/download';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addPurchaseComment,
  classifyPurchase,
  decidePurchaseStep,
  deletePurchase,
  deletePurchaseFile,
  fetchPurchaseDetail,
  fetchPurchaseRouteTemplates,
  revokePurchaseStep,
  transitionPurchase,
  updatePurchaseRoute,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import type { PurchaseDetail as PurchaseDetailType, PurchaseStep } from '@/types/features/purchases';
import type { UserListItem } from '@/types/features/users';

import { PurchaseStepper } from './components/PurchaseStepper';
import { StatusChip } from './components/StatusChip';
import { UrgencyChip } from './components/UrgencyChip';
import {
  PURCHASE_FILE_TYPE_CHOICES,
  PURCHASE_LAW_CHOICES,
  PURCHASE_METHOD_CHOICES,
} from './constants';
import { formatPurchaseAmount, formatPurchaseNumber, isPurchaseOverdue } from './utils';

/** PurchaseUserRef.name → firstname; lastname пустой (чипы диалога так показывают ФИО). */
function approverToUserListItem(approver: PurchaseStep): UserListItem | null {
  if (approver.approverUser?.id == null) {
    return null;
  }

  return {
    id: approver.approverUser.id,
    lastname: '',
    firstname: approver.approverUser.name,
    patronymic: '',
    login: '',
    phone: '',
    profession: approver.approverUser.position ?? '',
    status: null,
    statusLabel: '',
    organization: null,
    lastSeenAt: null,
    createdAt: null,
  };
}

interface PurchaseDetailProps {
  purchaseId: number;
}

type FeedEntry = {
  key: string;
  kind: 'history' | 'comment';
  authorName: string;
  text: string;
  comment: string | null;
  createdAt: string | null;
};

function buildActivityFeed(detail: PurchaseDetailType): FeedEntry[] {
  const history: FeedEntry[] = detail.history.map((entry) => ({
    key: `h-${entry.id}`,
    kind: 'history',
    authorName: entry.user?.name ?? '—',
    text: entry.fromStatus
      ? `${entry.fromStatus.label} → ${entry.toStatus.label}`
      : `Заявка создана (${entry.toStatus.label})`,
    comment: entry.comment,
    createdAt: entry.createdAt,
  }));

  const comments: FeedEntry[] = detail.comments.map((comment) => ({
    key: `c-${comment.id}`,
    kind: 'comment',
    authorName: comment.author?.name ?? '—',
    text: comment.text,
    comment: null,
    createdAt: comment.createdAt,
  }));

  return [...history, ...comments].sort((a, b) =>
    (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
  );
}

export function PurchaseDetail({ purchaseId }: PurchaseDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const confirmDialog = useConfirm();
  const promptDialog = usePrompt();
  const { detail, detailLoading, detailError, actionLoading } = useAppSelector((state) => state.purchases);

  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const categories = useAppSelector((state) => state.purchases.categories);
  const categoriesLoaded = useAppSelector((state) => state.purchases.categoriesLoaded);
  const routeTemplates = useAppSelector((state) => state.purchases.routeTemplates);
  const routeTemplatesLoaded = useAppSelector((state) => state.purchases.routeTemplatesLoaded);

  const [commentText, setCommentText] = useState('');
  const [uploadPending, setUploadPending] = useState(false);
  /* Пусто — тип ещё не выбирали руками. Подставляем тот, которого ждёт активный
     шаг маршрута: шаг «Договор и документы» не закроется без файла CONTRACT, и
     если залить его как «Прочее», заявка встанет намертво. Стадия договора
     теперь свойство шага, а не статуса — статуса CONTRACT_PENDING больше нет. */
  const [uploadType, setUploadType] = useState('');
  const requiredFileType = detail?.steps.find((step) => step.isActive && step.requiresFileType)
    ?.requiresFileType ?? null;
  const effectiveUploadType = uploadType || requiredFileType || 'OTHER';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Классификация (правит отдел закупок на рассмотрении)
  const [classifyDraft, setClassifyDraft] = useState({ categoryId: '', law: '', method: '' });
  const [classifySaving, setClassifySaving] = useState(false);

  const [isApproversDialogOpen, setIsApproversDialogOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchPurchaseDetail(purchaseId));
  }, [dispatch, purchaseId]);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

  // Заготовки маршрутов нужны только тому, кто вправе править маршрут
  useEffect(() => {
    if (detail?.actions.canEditRoute && !routeTemplatesLoaded) {
      void dispatch(fetchPurchaseRouteTemplates());
    }
  }, [detail?.actions.canEditRoute, dispatch, routeTemplatesLoaded]);

  useEffect(() => {
    if (detail && detail.id === purchaseId) {
      setClassifyDraft({
        categoryId: detail.category ? String(detail.category.id) : '',
        law: detail.law?.value ?? '',
        method: detail.method?.value ?? '',
      });
    }
  }, [detail, purchaseId]);

  /**
   * Шаг, по которому я вправе решать прямо сейчас. Не «моя строка в списке
   * согласантов», а именно активный шаг: до своей очереди кнопок нет.
   * Роль читается из самого шага, поэтому проверка одна на все роли.
   */
  const myStep = useMemo(
    () => detail?.steps.find((step) => step.id === detail.actions.activeStepId) ?? null,
    [detail],
  );

  const feed = useMemo(() => (detail ? buildActivityFeed(detail) : []), [detail]);

  const lastRejectComment = useMemo(() => {
    if (!detail || detail.status.value !== 'REJECTED') {
      return null;
    }
    const entry = [...detail.history].reverse().find((h) => h.toStatus.value === 'REJECTED');
    return entry?.comment ?? null;
  }, [detail]);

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
    const ok = await confirmDialog({
      title: 'Отправить заявку в отдел закупок?',
      confirmLabel: 'Отправить',
    });
    if (ok) {
      await runTransition('submit', undefined, 'Заявка отправлена в отдел закупок');
    }
  }, [confirmDialog, runTransition]);

  /**
   * Согласовать свой шаг. Решение необратимо: позиция закроется и следующим
   * участникам уйдут уведомления — отозвать это уже нельзя, только recall
   * отделом закупок. Поэтому подтверждение обязательно.
   */
  const handleApproveStep = useCallback(async () => {
    if (!myStep) return;
    const ok = await confirmDialog({
      title: 'Согласовать?',
      message: 'Отменить согласование потом нельзя — заявка уйдёт дальше по маршруту.',
      confirmLabel: 'Согласовать',
    });
    if (!ok) return;

    try {
      await dispatch(decidePurchaseStep(purchaseId, myStep.id, 'approve'));
      toast.success('Шаг согласован');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, myStep, purchaseId]);

  const handleRejectStep = useCallback(async () => {
    if (!myStep) return;
    const comment = await promptDialog({
      title: 'Вернуть на доработку',
      label: 'Комментарий для автора (обязательно)',
      placeholder: 'Что нужно исправить?',
      confirmLabel: 'Вернуть',
      required: true,
    });
    if (!comment) return;

    try {
      await dispatch(decidePurchaseStep(purchaseId, myStep.id, 'reject', comment));
      toast.success('Заявка возвращена на доработку');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, myStep, promptDialog, purchaseId]);

  /**
   * Снять свою подпись. Доступно только директору: у него на позиции обычно
   * никого больше нет, подпись закрывает её сразу, и «окна на передумать» не
   * остаётся. Сгорают и все согласования, полученные после.
   */
  const handleRevokeStep = useCallback(async () => {
    const stepId = detail?.actions.revokableStepId;
    if (stepId == null) return;

    const ok = await confirmDialog({
      title: 'Снять своё согласование?',
      message: 'Сгорят и все согласования, полученные после вашего. Участникам уйдут уведомления.',
      confirmLabel: 'Снять',
    });
    if (!ok) return;

    try {
      await dispatch(revokePurchaseStep(purchaseId, stepId));
      toast.success('Согласование снято');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, detail?.actions.revokableStepId, dispatch, purchaseId]);

  /** Отзыв: заявка ушла дальше, а маршрут надо переделать. Согласования сгорают. */
  const handleRecall = useCallback(async () => {
    const reason = await promptDialog({
      title: 'Отозвать маршрут',
      label: 'Причина (обязательно)',
      placeholder: 'Почему маршрут нужно переделать?',
      confirmLabel: 'Отозвать',
      required: true,
    });
    if (reason) {
      await runTransition('recall', { reason }, 'Маршрут отозван, заявка вернулась в отдел закупок');
    }
  }, [promptDialog, runTransition]);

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

  /** Персональные шаги маршрута — их состав и правит диалог. Ролевые не трогаем. */
  const initialSelectedApprovers = useMemo(
    () =>
      (detail?.steps ?? [])
        .filter((step) => step.decision.value === 'PENDING' && step.approverUser != null)
        .map(approverToUserListItem)
        .filter((user): user is UserListItem => user != null),
    [detail?.steps],
  );

  /**
   * Правка состава согласантов = замена незакрытой части маршрута.
   *
   * Шлём весь pending целиком, а не дельту: сервер заменяет непройденную часть
   * маршрута присланным списком. Уже принятые решения он не трогает — они аудит,
   * их и удалить нельзя. Ролевые и обязательные шаги (директор от своего порога)
   * всегда остаются в payload: без них PUT /route вернёт 409.
   */
  const handleAssignApprovers = useCallback(
    async (users: UserListItem[]) => {
      if (!detail) return;

      const pending = detail.steps.filter((step) => step.decision.value === 'PENDING');
      const selectedIds = new Set(users.map((user) => user.id));
      const insertAt = (myStep?.position ?? 0) + 1;

      const kept = pending.filter(
        (step) =>
          step.approverUser == null // ролевые шаги диалог не трогает
          || step.mandatory
          || step.id === myStep?.id
          || (step.approverUser.id != null && selectedIds.has(step.approverUser.id)),
      );

      const alreadyThere = new Set(
        kept.map((step) => step.approverUser?.id).filter((id): id is number => id != null),
      );

      const payloadSteps = [
        ...kept.map((step) => ({
          position: step.position,
          kind: (step.approverUser ? 'USER' : 'ROLE') as 'USER' | 'ROLE',
          role: step.approverRole?.value,
          userId: step.approverUser?.id ?? undefined,
          title: step.title,
          requiresFileType: step.requiresFileType,
        })),
        ...users
          .filter((user) => !alreadyThere.has(user.id))
          .map((user) => ({ position: insertAt, kind: 'USER' as const, userId: user.id })),
      ];

      if (payloadSteps.length === pending.length
        && pending.every((step) => kept.includes(step))) {
        toast.info('Состав согласантов не изменился');
        return;
      }

      try {
        await dispatch(updatePurchaseRoute(purchaseId, { steps: payloadSteps }));
        toast.success('Маршрут обновлён');
      } catch {
        // apiFetch показывает toast
      }
    },
    [detail, dispatch, myStep, purchaseId],
  );

  /** Переключить заявку на другую заготовку маршрута. */
  const handleSwitchTemplate = useCallback(
    async (templateId: number) => {
      try {
        await dispatch(updatePurchaseRoute(purchaseId, { templateId }));
        toast.success('Маршрут переключён');
      } catch {
        // apiFetch показывает toast
      }
    },
    [dispatch, purchaseId],
  );

  const handleCancel = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Отменить заявку?',
      message: 'Заявка перейдёт в статус «Отменено». Это действие необратимо.',
      confirmLabel: 'Отменить заявку',
      danger: true,
    });
    if (ok) {
      await runTransition('cancel', undefined, 'Заявка отменена');
    }
  }, [confirmDialog, runTransition]);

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

  const handleTogglePriority = useCallback(async () => {
    if (!detail) {
      return;
    }
    const next = detail.priority.value === 'URGENT' ? 'NORMAL' : 'URGENT';
    await runTransition('priority', { priority: next },
      next === 'URGENT' ? 'Заявка отмечена срочной' : 'Срочность снята');
  }, [detail, runTransition]);

  const handleAddComment = useCallback(async () => {
    const text = commentText.trim();
    if (!text) {
      return;
    }
    try {
      await dispatch(addPurchaseComment(purchaseId, text));
      setCommentText('');
      toast.success('Комментарий добавлен');
    } catch {
      // apiFetch показывает toast
    }
  }, [commentText, dispatch, purchaseId]);

  const handleUploadFile = useCallback(async (file: File | null) => {
    if (!file) {
      return;
    }
    setUploadPending(true);
    try {
      await dispatch(uploadPurchaseFile(purchaseId, file, effectiveUploadType));
      toast.success('Файл загружен');
    } catch {
      // apiFetch показывает toast
    } finally {
      setUploadPending(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [dispatch, purchaseId, effectiveUploadType]);

  const handleDeleteFile = useCallback(async (fileId: number) => {
    const ok = await confirmDialog({
      title: 'Удалить файл?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(deletePurchaseFile(purchaseId, fileId));
      toast.success('Файл удалён');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId]);

  // Ролевого гейта нет: приглашённый согласант может не иметь закупочных ролей,
  // право на просмотр решает бэкенд (voter) — при отказе придёт detailError.
  if (detailLoading && detail === null) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="p-4 text-sm text-danger" role="alert">
        {detailError}
      </div>
    );
  }

  if (!detail) {
    return <div className="p-4 text-sm">Заявка не найдена.</div>;
  }

  const { actions } = detail;
  const overdue = isPurchaseOverdue(detail.dueDate, detail.status.value);

  return (
    <div className="space-y-4 p-2 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onPress={() => router.push('/purchases')}>
          Назад к списку
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Заявка №{detail.id}</h1>
        <StatusChip status={detail.status} />
        <UrgencyChip priority={detail.priority} />
      </div>

      {detail.status.value === 'REJECTED' ? (
        <div className="rounded-lg border border-danger bg-danger-50 p-4 text-sm" role="alert">
          <div className="font-medium text-danger">Возвращено на доработку</div>
          {lastRejectComment ? (
            <div className="mt-1 whitespace-pre-wrap">{lastRejectComment}</div>
          ) : null}
          {actions.canEdit ? (
            <Button
              className="mt-3"
              size="sm"
              variant="primary"
              onPress={() => router.push(`/purchases/${detail.id}/edit`)}
            >
              Исправить и подать заново
            </Button>
          ) : null}
        </div>
      ) : null}

      {detail.status.value === 'CANCELLED' ? (
        <div className="rounded-lg border p-4 text-sm text-muted" role="alert">
          Заявка отменена.
        </div>
      ) : null}

      <Widget className="w-full">
        <Widget.Content className="space-y-6 py-5">
          <PurchaseStepper status={detail.status.value} steps={detail.steps} />

          <dl className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <dt className="text-muted text-sm">Название</dt>
            <dd className="font-medium">{detail.title}</dd>

            <dt className="text-muted text-sm">Департамент</dt>
            <dd>{detail.organization.name ?? '—'}</dd>

            <dt className="text-muted text-sm">Автор</dt>
            <dd>{detail.createdBy?.name ?? '—'}</dd>

            <dt className="text-muted text-sm">Исполнитель</dt>
            <dd>{detail.executor?.name ?? '—'}</dd>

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

            <dt className="text-muted text-sm">Категория закупки</dt>
            <dd>{detail.method?.label ?? '—'}</dd>

            {detail.description ? (
              <>
                <dt className="text-muted text-sm">Описание</dt>
                <dd className="whitespace-pre-wrap">{detail.description}</dd>
              </>
            ) : null}

            {detail.technicalSpec ? (
              <>
                <dt className="text-muted text-sm">Техническое задание</dt>
                <dd className="whitespace-pre-wrap">{detail.technicalSpec}</dd>
              </>
            ) : null}

            {detail.justification ? (
              <>
                <dt className="text-muted text-sm">Пояснительная записка</dt>
                <dd className="whitespace-pre-wrap">{detail.justification}</dd>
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
                  aria-label="Категория закупки"
                >
                  <Label>Категория закупки</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox aria-label="Категории закупки">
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

          <div className="flex flex-wrap gap-2 border-t pt-4">
            {actions.canSubmit ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSubmit()}>
                Отправить в отдел закупок
              </Button>
            ) : null}
            {/* Не моя очередь — говорим, кого ждём: иначе непонятно, почему нет кнопок */}
            {detail.status.value === 'ON_APPROVAL' && !actions.canApproveStep && detail.currentStep ? (
              <p className="text-muted w-full text-xs" role="status">
                Ждём: {detail.currentStep.labels.join(', ')}
              </p>
            ) : null}
            {/* Одна пара кнопок на все роли: право даёт шаг, а не статус и не роль */}
            {actions.canApproveStep && myStep ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleApproveStep()}>
                {myStep.title ? `Согласовать: ${myStep.title}` : 'Согласовать'}
              </Button>
            ) : null}
            {actions.canRejectStep ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRejectStep()}>
                Вернуть на доработку
              </Button>
            ) : null}
            {actions.canRevokeStep ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRevokeStep()}>
                Снять согласование
              </Button>
            ) : null}
            {actions.canRecall ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleRecall()}>
                Отозвать маршрут
              </Button>
            ) : null}
            {actions.canAdvance && actions.nextStatus ? (
              <Button variant="primary" size="sm" isPending={actionLoading}
                onPress={() => void runTransition('status', { status: actions.nextStatus?.value }, 'Статус обновлён')}>
                Отметить: {actions.nextStatus.label}
              </Button>
            ) : null}
            {actions.canConfirm ? (
              <Button variant="primary" size="sm" isPending={actionLoading}
                onPress={() => void runTransition('confirm', undefined, 'Получение подтверждено')}>
                Подтвердить получение
              </Button>
            ) : null}
            {actions.canSetPriority ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleTogglePriority()}>
                {detail.priority.value === 'URGENT' ? 'Снять срочность' : 'Отметить срочной'}
              </Button>
            ) : null}
            {actions.canEdit && detail.status.value !== 'REJECTED' ? (
              <Button variant="secondary" size="sm" onPress={() => router.push(`/purchases/${detail.id}/edit`)}>
                Редактировать
              </Button>
            ) : null}
            {actions.canCancel ? (
              <Button variant="secondary" size="sm" className="text-danger" isPending={actionLoading}
                onPress={() => void handleCancel()}>
                Отменить заявку
              </Button>
            ) : null}
            {actions.canDelete ? (
              <Button variant="secondary" size="sm" className="text-danger" onPress={() => void handleDelete()}>
                Удалить черновик
              </Button>
            ) : null}
          </div>
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Позиции ({detail.items.length})</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          {detail.items.length === 0 ? (
            <div className="text-muted text-sm">Позиции не добавлены.</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted border-b text-left text-xs">
                  <th className="py-2 font-normal">Наименование</th>
                  <th className="py-2 text-right font-normal">Кол-во</th>
                  <th className="py-2 text-right font-normal">Ед.</th>
                  <th className="py-2 text-right font-normal">Цена, ₽</th>
                  <th className="py-2 text-right font-normal">Итого, ₽</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr key={item.id ?? item.position} className="border-b last:border-0">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2 text-right">{Number(item.quantity)}</td>
                    <td className="py-2 text-right">{item.unit}</td>
                    <td className="py-2 text-right tabular-nums">{formatPurchaseNumber(Number(item.estimatedPrice))}</td>
                    <td className="py-2 text-right tabular-nums">
                      {formatPurchaseNumber(Number(item.quantity) * Number(item.estimatedPrice))}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2 font-medium">Итого</td>
                  <td colSpan={3} />
                  <td className="py-2 text-right font-medium tabular-nums">{formatPurchaseNumber(detail.totalAmount)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </Widget.Content>
      </Widget>

      {detail.steps.length > 0 ? (
        <Widget className="w-full">
          <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
            <Widget.Title>
              Маршрут согласования{detail.routeTemplate?.name ? ` · ${detail.routeTemplate.name}` : ''}
            </Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-4">
            <ol className="space-y-2">
              {detail.steps.map((step) => {
                const decided = step.decision.value !== 'PENDING';
                const approved = step.decision.value === 'APPROVED';

                return (
                  <li
                    key={step.id}
                    className={`flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm ${
                      step.isActive ? 'border-accent' : ''
                    }`}
                  >
                    <span className="text-muted w-6 shrink-0 text-xs tabular-nums">{step.position}</span>
                    <span className="font-medium">
                      {step.title ?? step.approverRole?.label ?? step.approverUser?.name ?? 'Согласование'}
                    </span>
                    {/* Кого ждали: у ролевого шага человек не назван — подпишет любой носитель */}
                    {step.approverUser ? (
                      <span className="text-muted text-xs">{step.approverUser.name}</span>
                    ) : null}
                    <Chip
                      size="sm"
                      color={approved ? 'success' : step.decision.value === 'REJECTED' ? 'danger' : 'default'}
                      variant="primary"
                      className={decided ? 'text-white' : ''}
                    >
                      {step.isActive && !decided ? 'Сейчас здесь' : step.decision.label}
                    </Chip>
                    {step.mandatory ? (
                      <span className="text-muted text-xs" title="Удалить этот шаг нельзя">
                        обязательный
                      </span>
                    ) : null}
                    {step.requiresFileType === 'CONTRACT' ? (
                      <span className="text-muted text-xs">нужен договор</span>
                    ) : null}
                    {/* Кто фактически нажал — у ролевого шага это единственный след */}
                    {step.decidedBy ? (
                      <span className="text-muted ml-auto text-xs">
                        {step.decidedBy.name}
                        {step.decidedAt ? `, ${formatDateTimeHumanized(step.decidedAt)}` : ''}
                      </span>
                    ) : null}
                    {step.comment ? (
                      <p className="text-muted w-full text-xs">{step.comment}</p>
                    ) : null}
                  </li>
                );
              })}
            </ol>

            {actions.canEditRoute && routeTemplates.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                <span className="text-muted text-xs">Применить заготовку:</span>
                {routeTemplates
                  .filter((template) => template.active && template.id !== detail.routeTemplate?.id)
                  .map((template) => (
                    <Button
                      key={template.id}
                      size="sm"
                      variant="secondary"
                      isPending={actionLoading}
                      onPress={() => void handleSwitchTemplate(template.id)}
                    >
                      {template.name}
                    </Button>
                  ))}
              </div>
            ) : null}
          </Widget.Content>
          {actions.canEditRoute ? (
            <Widget.Footer className="justify-end">
              <Button variant="primary" onPress={() => setIsApproversDialogOpen(true)}>
                <Persons className="size-4" />
                Изменить состав согласантов
              </Button>
            </Widget.Footer>
          ) : null}
        </Widget>
      ) : null}

      <UserAssignDialog
        mode="multiple"
        errorMessage="Не удалось обновить состав согласантов"
        isOpen={isApproversDialogOpen}
        title="Согласанты"
        description="Выберите сотрудников, которые должны согласовать заявку."
        initialSelectedUsers={initialSelectedApprovers}
        onAssignMany={handleAssignApprovers}
        onOpenChange={setIsApproversDialogOpen}
      />

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Файлы ({detail.files.length})</Widget.Title>
          {actions.canComment ? (
            <div className="flex items-center gap-2">
              <Select
                className="w-56"
                value={effectiveUploadType}
                onChange={(next: Key | null) => setUploadType(next ? String(next) : 'OTHER')}
                aria-label="Тип файла"
              >
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox aria-label="Типы файлов">
                    {PURCHASE_FILE_TYPE_CHOICES.map((choice) => (
                      <ListBox.Item key={choice.value} id={choice.value} textValue={choice.label}>
                        {choice.label}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(event) => void handleUploadFile(event.target.files?.[0] ?? null)}
              />
              <Button size="sm" variant="secondary" isPending={uploadPending}
                onPress={() => fileInputRef.current?.click()}>
                Загрузить файл
              </Button>
            </div>
          ) : null}
        </Widget.Header>
        <Widget.Content>
          {detail.status.value === 'CONTRACT_PENDING' && !detail.files.some((f) => f.type.value === 'CONTRACT') ? (
            <div className="mb-2 text-sm text-warning">
              Приложите договор — без него заявку нельзя отправить на оплату.
            </div>
          ) : null}
          {detail.files.length === 0 ? (
            <div className="text-muted text-sm">Файлов нет.</div>
          ) : (
            <ul className="space-y-2">
              {detail.files.map((file) => (
                <li key={file.id} className="flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 text-accent hover:underline"
                    onClick={() => void downloadAuthedFile(file.downloadUrl, file.originalName)}
                  >
                    <ArrowDownToLine className="size-4" />
                    {file.originalName}
                  </button>
                  {file.type.value !== 'OTHER' ? (
                    <Chip size="sm" color="accent" variant="primary" className="text-white">
                      {file.type.label}
                    </Chip>
                  ) : null}
                  <span className="text-muted text-xs">
                    {file.uploadedBy?.name ?? '—'} · {formatDateTimeHumanized(file.createdAt ?? '')}
                  </span>
                  {file.canDelete ? (
                    <button
                      type="button"
                      aria-label="Удалить файл"
                      className="text-muted hover:text-danger"
                      onClick={() => void handleDeleteFile(file.id)}
                    >
                      <TrashBin className="size-4" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Активность</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-4">
          {actions.canComment ? (
            <div className="space-y-2">
              <TextField aria-label="Комментарий">
                <TextArea
                  rows={3}
                  value={commentText}
                  onChange={(event) => setCommentText(event.target.value)}
                  placeholder="Написать комментарий"
                />
              </TextField>
              <Button size="sm" variant="primary" isDisabled={!commentText.trim()}
                onPress={() => void handleAddComment()}>
                Комментировать
              </Button>
            </div>
          ) : null}

          {feed.length === 0 ? (
            <div className="text-muted text-sm">Пока нет активности.</div>
          ) : (
            <ul className="space-y-3">
              {feed.map((entry) => (
                <li key={entry.key} className="flex gap-2 text-sm">
                  {entry.kind === 'history' ? (
                    <ArrowRight className="text-muted mt-0.5 size-4 shrink-0" />
                  ) : (
                    <CommentIcon className="text-muted mt-0.5 size-4 shrink-0" />
                  )}
                  <div>
                    <span className="text-muted text-xs">
                      {entry.authorName} · {entry.createdAt ? formatDateTimeHumanized(entry.createdAt) : '—'}
                    </span>
                    <div className="whitespace-pre-wrap">{entry.text}</div>
                    {entry.comment ? (
                      <div className="text-muted mt-0.5 text-xs whitespace-pre-wrap">{entry.comment}</div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Widget.Content>
      </Widget>
    </div>
  );
}
