'use client';

import { ArrowDownToLine, Comment as CommentIcon, ArrowRight, Plus, TrashBin } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Chip, Input, Label, ListBox, Select, Spinner, Switch, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { downloadAuthedFile } from '@/lib/download';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseCategories } from '@/redux/purchaseCategories/purchaseCategoriesThunk';
import {
  addPurchaseComment,
  classifyPurchase,
  confirmPurchaseApproval,
  deletePurchase,
  deletePurchaseFile,
  fetchPurchaseDetail,
  invitePurchaseApprover,
  removePurchaseApprover,
  transitionPurchase,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail as PurchaseDetailType } from '@/types/features/purchases';

import { PurchaseStepper } from './PurchaseStepper';
import {
  PURCHASE_FILE_TYPE_CHOICES,
  PURCHASE_LAW_CHOICES,
  PURCHASE_METHOD_CHOICES,
} from './constants';
import { formatPurchaseAmount, formatPurchaseNumber, getPurchaseStatusColor, isPurchaseOverdue } from './utils';

interface UserSearchResult {
  id: number;
  fullName: string;
  profession: string | null;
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

  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const categories = useAppSelector((state) => state.purchaseCategories.items);
  const categoriesLoaded = useAppSelector((state) => state.purchaseCategories.loaded);

  const [commentText, setCommentText] = useState('');
  const [uploadPending, setUploadPending] = useState(false);
  /* Пусто — тип ещё не выбирали руками: на стадии договора подставляем «Договор»,
     иначе «Прочее». Иначе договор уедет в «Прочее» и заявка не уйдёт на оплату. */
  const [uploadType, setUploadType] = useState('');
  const effectiveUploadType = uploadType
    || (detail?.status.value === 'CONTRACT_PENDING' ? 'CONTRACT' : 'OTHER');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Классификация (правит отдел закупок на рассмотрении)
  const [classifyDraft, setClassifyDraft] = useState({ categoryId: '', law: '', method: '' });
  const [classifySaving, setClassifySaving] = useState(false);

  // Приглашение согласантов
  const [approverQuery, setApproverQuery] = useState('');
  const [approverResults, setApproverResults] = useState<UserSearchResult[]>([]);
  const [approverSearching, setApproverSearching] = useState(false);

  useEffect(() => {
    void dispatch(fetchPurchaseDetail(purchaseId));
  }, [dispatch, purchaseId]);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

  useEffect(() => {
    if (detail && detail.id === purchaseId) {
      setClassifyDraft({
        categoryId: detail.category ? String(detail.category.id) : '',
        law: detail.law?.value ?? '',
        method: detail.method?.value ?? '',
      });
    }
  }, [detail, purchaseId]);

  const myApprover = useMemo(
    () => detail?.approvers.find((approver) => approver.user?.id === currentUserId) ?? null,
    [currentUserId, detail],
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

  const handleSendToApprovers = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Отправить заявку на согласование?',
      message: 'Согласанты получат уведомления; директору заявка уйдёт после подтверждения всех.',
      confirmLabel: 'Отправить',
    });
    if (ok) {
      await runTransition('send-to-approvers', undefined, 'Заявка отправлена на согласование');
    }
  }, [confirmDialog, runTransition]);

  const handleSendToDirector = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Направить заявку директору на согласование?',
      confirmLabel: 'Направить',
    });
    if (ok) {
      await runTransition('send-to-director', undefined, 'Заявка направлена директору');
    }
  }, [confirmDialog, runTransition]);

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

  const handleSearchApprovers = useCallback(async () => {
    const query = approverQuery.trim();
    if (query.length < 2) {
      setApproverResults([]);
      return;
    }
    setApproverSearching(true);
    try {
      const data = await apiFetch<{ users: UserSearchResult[] }>(
        `/spa/api/documents-flow/users/search?query=${encodeURIComponent(query)}`,
        {
          method: 'GET',
          credentials: 'include',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      setApproverResults(data.users);
    } catch {
      // apiFetch показывает toast
    } finally {
      setApproverSearching(false);
    }
  }, [accessToken, approverQuery]);

  const handleInviteApprover = useCallback(async (userId: number) => {
    try {
      await dispatch(invitePurchaseApprover(purchaseId, userId));
      setApproverQuery('');
      setApproverResults([]);
      toast.success('Согласант приглашён');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, purchaseId]);

  const handleRemoveApprover = useCallback(async (userId: number, name: string) => {
    const ok = await confirmDialog({
      title: `Убрать согласанта «${name}»?`,
      confirmLabel: 'Убрать',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await dispatch(removePurchaseApprover(purchaseId, userId));
      toast.success('Согласант убран');
    } catch {
      // apiFetch показывает toast
    }
  }, [confirmDialog, dispatch, purchaseId]);

  const handleConfirmApprovalToggle = useCallback(async (confirmed: boolean) => {
    try {
      await dispatch(confirmPurchaseApproval(purchaseId, confirmed));
      toast.success(confirmed ? 'Вы подтвердили согласование' : 'Подтверждение снято');
    } catch {
      // apiFetch показывает toast
    }
  }, [dispatch, purchaseId]);

  const handleApprove = useCallback(async () => {
    const ok = await confirmDialog({
      title: 'Согласовать заявку?',
      confirmLabel: 'Согласовать',
    });
    if (ok) {
      await runTransition('approve', undefined, 'Заявка согласована');
    }
  }, [confirmDialog, runTransition]);

  const handleReject = useCallback(async () => {
    const comment = await promptDialog({
      title: 'Вернуть на доработку',
      label: 'Комментарий для автора (обязательно)',
      placeholder: 'Что нужно исправить?',
      confirmLabel: 'Вернуть',
      required: true,
    });
    if (comment) {
      await runTransition('reject', { comment }, 'Заявка возвращена на доработку');
    }
  }, [promptDialog, runTransition]);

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
        <Chip size="sm" color={getPurchaseStatusColor(detail.status.value)} variant="soft">
          {detail.status.label}
        </Chip>
        {detail.priority.value === 'URGENT' ? (
          <Chip size="sm" color="danger" variant="soft">
            Срочно
          </Chip>
        ) : null}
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
          <PurchaseStepper status={detail.status.value} />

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
            {/* Гейт: заявка на этапе согласантов — ждём подтверждения всех */}
            {detail.status.value === 'APPROVERS_PENDING'
              && detail.approvers.some((approver) => approver.confirmedAt === null) ? (
                <p className="text-muted w-full text-xs" role="status">
                  Директору заявка уйдёт после подтверждения всех согласантов. Ждём:{' '}
                  {detail.approvers
                    .filter((approver) => approver.confirmedAt === null)
                    .map((approver) => approver.user?.name ?? '—')
                    .join(', ')}
                </p>
              ) : null}
            {actions.canSendToApprovers ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSendToApprovers()}>
                На согласование
              </Button>
            ) : null}
            {actions.canSendToDirector ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSendToDirector()}>
                Направить директору
              </Button>
            ) : null}
            {actions.canApprove ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleApprove()}>
                Согласовать
              </Button>
            ) : null}
            {actions.canReject ? (
              <Button variant="secondary" size="sm" isPending={actionLoading} onPress={() => void handleReject()}>
                Вернуть на доработку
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

      {detail.approvers.length > 0 || actions.canInvite ? (
        <Widget className="w-full">
          <Widget.Header>
            <Widget.Title>Согласанты ({detail.approvers.length})</Widget.Title>
          </Widget.Header>
          <Widget.Content className="space-y-4">
            {myApprover ? (
              <div className="flex items-center gap-3 rounded-lg border p-3">
                <Switch
                  aria-label="Согласовано"
                  isDisabled={!actions.canConfirmApproval}
                  isSelected={myApprover.confirmedAt !== null}
                  onChange={(next) => void handleConfirmApprovalToggle(next)}
                >
                  <Switch.Content>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>
                <span className="text-sm">
                  {myApprover.confirmedAt !== null
                    ? 'Вы подтвердили согласование'
                    : 'Вас пригласили согласовать заявку — подтвердите тогглом'}
                </span>
              </div>
            ) : null}

            {detail.approvers.length > 0 ? (
              <ul className="space-y-2">
                {detail.approvers.map((approver) => (
                  <li key={approver.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{approver.user?.name ?? '—'}</span>
                    <Chip
                      size="sm"
                      color={approver.confirmedAt !== null ? 'success' : 'default'}
                      variant="soft"
                    >
                      {approver.confirmedAt !== null ? 'Согласовано' : 'Ожидает'}
                    </Chip>
                    <span className="text-muted text-xs">
                      пригласил(а) {approver.invitedBy?.name ?? '—'}
                    </span>
                    {actions.canInvite && approver.user?.id != null ? (
                      <button
                        type="button"
                        aria-label="Убрать согласанта"
                        className="text-muted hover:text-danger"
                        onClick={() =>
                          void handleRemoveApprover(approver.user!.id!, approver.user?.name ?? '')}
                      >
                        <TrashBin className="size-4" />
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="text-muted text-sm">Согласанты не приглашены.</div>
            )}

            {actions.canInvite ? (
              <div className="space-y-2 border-t pt-3">
                <div className="flex gap-2">
                  <TextField className="flex-1">
                    <Input
                      aria-label="Поиск сотрудника"
                      value={approverQuery}
                      onChange={(event) => setApproverQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          void handleSearchApprovers();
                        }
                      }}
                      placeholder="Пригласить: фамилия или имя сотрудника"
                    />
                  </TextField>
                  <Button size="sm" variant="secondary" isPending={approverSearching}
                    onPress={() => void handleSearchApprovers()}>
                    Найти
                  </Button>
                </div>
                {approverResults.length > 0 ? (
                  <ul className="space-y-1">
                    {approverResults
                      .filter((user) => !detail.approvers.some((a) => a.user?.id === user.id))
                      .map((user) => (
                        <li key={user.id}>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-default-100"
                            onClick={() => void handleInviteApprover(user.id)}
                          >
                            <Plus className="size-3.5" />
                            <span>{user.fullName}</span>
                            {user.profession ? (
                              <span className="text-muted text-xs">{user.profession}</span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </Widget.Content>
        </Widget>
      ) : null}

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
                    <Chip size="sm" color="accent" variant="soft">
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
              <TextField>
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
