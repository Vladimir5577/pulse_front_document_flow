'use client';

import { ArrowDownToLine, Comment as CommentIcon, ArrowRight, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useConfirm, usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { downloadAuthedFile } from '@/lib/download';
import { formatDate, formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addPurchaseComment,
  deletePurchase,
  deletePurchaseFile,
  fetchPurchaseDetail,
  transitionPurchase,
  uploadPurchaseFile,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail as PurchaseDetailType } from '@/types/features/purchases';

import { PurchaseStepper } from './PurchaseStepper';
import { PURCHASE_ROLES } from './constants';
import { formatPurchaseAmount, getPurchaseStatusColor, isPurchaseOverdue } from './utils';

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
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canView = PURCHASE_ROLES.some((role) => userRoles.includes(role));

  const [commentText, setCommentText] = useState('');
  const [uploadPending, setUploadPending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void dispatch(fetchPurchaseDetail(purchaseId));
  }, [dispatch, purchaseId]);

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
      title: 'Отправить заявку на согласование?',
      confirmLabel: 'Отправить',
    });
    if (ok) {
      await runTransition('submit', undefined, 'Заявка отправлена на согласование');
    }
  }, [confirmDialog, runTransition]);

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
      await dispatch(uploadPurchaseFile(purchaseId, file));
      toast.success('Файл загружен');
    } catch {
      // apiFetch показывает toast
    } finally {
      setUploadPending(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [dispatch, purchaseId]);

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

  if (!canView) {
    return (
      <div className="p-4 text-sm text-danger">
        Недостаточно прав для просмотра закупок.
      </div>
    );
  }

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

            {detail.description ? (
              <>
                <dt className="text-muted text-sm">Описание</dt>
                <dd className="whitespace-pre-wrap">{detail.description}</dd>
              </>
            ) : null}
          </dl>

          <div className="flex flex-wrap gap-2 border-t pt-4">
            {actions.canSubmit ? (
              <Button variant="primary" size="sm" isPending={actionLoading} onPress={() => void handleSubmit()}>
                Отправить на согласование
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
            {actions.canTake ? (
              <Button variant="primary" size="sm" isPending={actionLoading}
                onPress={() => void runTransition('take', undefined, 'Заявка взята в работу')}>
                Взять в работу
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
                  <th className="py-2 text-right font-normal">Цена</th>
                  <th className="py-2 text-right font-normal">Итого</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr key={item.id ?? item.position} className="border-b last:border-0">
                    <td className="py-2">{item.name}</td>
                    <td className="py-2 text-right">{Number(item.quantity)}</td>
                    <td className="py-2 text-right">{item.unit}</td>
                    <td className="py-2 text-right">{formatPurchaseAmount(Number(item.estimatedPrice))}</td>
                    <td className="py-2 text-right">
                      {formatPurchaseAmount(Number(item.quantity) * Number(item.estimatedPrice))}
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2 font-medium">Итого</td>
                  <td colSpan={3} />
                  <td className="py-2 text-right font-medium">{formatPurchaseAmount(detail.totalAmount)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </Widget.Content>
      </Widget>

      <Widget className="w-full">
        <Widget.Header className="flex h-auto flex-row items-center justify-between py-3">
          <Widget.Title>Файлы ({detail.files.length})</Widget.Title>
          {actions.canComment ? (
            <div>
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
                  <span className="text-muted text-xs">
                    {file.uploadedBy?.name ?? '—'} · {formatDateTimeHumanized(file.createdAt ?? '')}
                  </span>
                  <button
                    type="button"
                    aria-label="Удалить файл"
                    className="text-muted hover:text-danger"
                    onClick={() => void handleDeleteFile(file.id)}
                  >
                    <TrashBin className="size-4" />
                  </button>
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
