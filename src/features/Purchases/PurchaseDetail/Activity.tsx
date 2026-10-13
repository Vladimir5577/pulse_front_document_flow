'use client';

import { ArrowRight, Comment as CommentIcon, TrashBin } from '@gravity-ui/icons';
import { Button, Separator, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { WikiText } from '@/components/WikiText';
import { PURCHASE_FEED_PAGE_SIZE } from '@/features/Purchases/constants';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addPurchaseComment,
  deletePurchaseActivity,
  fetchPurchaseComments,
  fetchPurchaseHistory,
} from '@/redux/purchases/purchasesThunk';
import type {
  PurchaseComment,
  PurchaseDetail,
  PurchaseHistoryEntry,
  PurchasePagedList,
  PurchasePagination,
} from '@/types/features/purchases';

interface ActivityProps {
  detail: PurchaseDetail;
  purchaseId: number;
}

const EMPTY_PAGINATION: PurchasePagination = {
  current_page: 1,
  items_per_page: PURCHASE_FEED_PAGE_SIZE,
  total_items: 0,
  total_pages: 0,
};

/**
 * Строка ленты. Основной текст — код события, а не смена статуса: почти всё
 * согласование идёт внутри одного ON_APPROVAL, и по статусам лента выглядела бы
 * как «На согласовании → На согласовании». Статусы дописываем, только если они
 * действительно поменялись.
 */
function describeHistoryEntry(entry: PurchaseHistoryEntry): string {
  const from = entry.fromStatus;
  const movedStatus = from !== null && from.value !== entry.toStatus.value;

  if (entry.action === null) {
    return movedStatus ? `${from.label} → ${entry.toStatus.label}` : entry.toStatus.label;
  }

  return movedStatus
    ? `${entry.action.label} · ${from.label} → ${entry.toStatus.label}`
    : entry.action.label;
}

export function Activity({ detail, purchaseId }: ActivityProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const isAdmin = useAppSelector((state) => state.auth.user?.roles.includes('ROLE_ADMIN') ?? false);
  const [commentText, setCommentText] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const commentSavingRef = useRef(false);

  const [comments, setComments] = useState<PurchaseComment[]>([]);
  const [commentsPage, setCommentsPage] = useState<PurchasePagination>(EMPTY_PAGINATION);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<PurchaseHistoryEntry[]>([]);
  const [historyPage, setHistoryPage] = useState<PurchasePagination>(EMPTY_PAGINATION);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadComments = useCallback(async (page: number) => {
    setCommentsLoading(true);
    try {
      let data: PurchasePagedList<PurchaseComment> = await dispatch(fetchPurchaseComments(purchaseId, page));
      if (data.items.length === 0 && page > 1) {
        data = await dispatch(fetchPurchaseComments(purchaseId, page - 1));
      }
      setComments(data.items);
      setCommentsPage(data.pagination);
    } catch {
      // apiFetch показывает toast
    } finally {
      setCommentsLoading(false);
    }
  }, [dispatch, purchaseId]);

  const loadHistory = useCallback(async (page: number) => {
    setHistoryLoading(true);
    try {
      let data: PurchasePagedList<PurchaseHistoryEntry> = await dispatch(fetchPurchaseHistory(purchaseId, page));
      if (data.items.length === 0 && page > 1) {
        data = await dispatch(fetchPurchaseHistory(purchaseId, page - 1));
      }
      setHistory(data.items);
      setHistoryPage(data.pagination);
    } catch {
      // apiFetch показывает toast
    } finally {
      setHistoryLoading(false);
    }
  }, [dispatch, purchaseId]);

  useEffect(() => {
    setHistoryOpen(false);
    setHistory([]);
    setHistoryPage(EMPTY_PAGINATION);
    void loadComments(1);
  }, [loadComments]);

  const handleDelete = useCallback(async (kind: 'comment' | 'history', id: number) => {
    const ok = await confirmDialog({
      title: 'Удалить запись?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) {
      return;
    }
    const key = `${kind}-${id}`;
    setDeletingKey(key);
    try {
      await dispatch(deletePurchaseActivity(purchaseId, kind, id));
      toast.success('Запись удалена');
      if (kind === 'comment') {
        await loadComments(commentsPage.current_page);
      } else {
        await loadHistory(historyPage.current_page);
      }
    } catch {
      // apiFetch показывает toast
    } finally {
      setDeletingKey(null);
    }
  }, [commentsPage.current_page, confirmDialog, dispatch, historyPage.current_page, loadComments, loadHistory, purchaseId]);

  const handleAddComment = useCallback(async () => {
    const text = commentText.trim();
    if (!text || commentSavingRef.current) {
      return;
    }
    commentSavingRef.current = true;
    setCommentSaving(true);
    try {
      await dispatch(addPurchaseComment(purchaseId, text));
      setCommentText('');
      toast.success('Комментарий добавлен');
      await loadComments(1);
    } catch {
      // apiFetch показывает toast
    } finally {
      commentSavingRef.current = false;
      setCommentSaving(false);
    }
  }, [commentText, dispatch, loadComments, purchaseId]);

  const handleShowHistory = useCallback(() => {
    setHistoryOpen(true);
    void loadHistory(1);
  }, [loadHistory]);

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Комментарии и активность</Widget.Title>
      </Widget.Header>
      <Widget.Content className="space-y-4">
        {detail.actions.canComment ? (
          <div className="space-y-2">
            <TextField aria-label="Комментарий">
              <TextArea
                rows={3}
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Написать комментарий"
              />
            </TextField>
            <Button
              size="sm"
              variant="primary"
              isDisabled={!commentText.trim()}
              isPending={commentSaving}
              onPress={() => void handleAddComment()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  Комментировать
                </>
              )}
            </Button>
          </div>
        ) : null}

        {commentsLoading && comments.length === 0 ? (
          <div className="flex justify-center py-4">
            <Spinner size="sm" color="accent" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-muted text-sm">Пока нет комментариев.</div>
        ) : (
          <ul className="space-y-3">
            {comments.map((comment) => (
              <li key={`c-${comment.id}`} className="flex gap-2 text-sm">
                <CommentIcon className="text-muted mt-0.5 size-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-muted text-xs">
                    {comment.author?.name ?? '—'} · {comment.createdAt ? formatDateTimeHumanized(comment.createdAt) : '—'}
                  </span>
                  <div className="whitespace-pre-wrap"><WikiText text={comment.text} /></div>
                </div>
                {isAdmin ? (
                  <ButtonIcon
                    label="Удалить комментарий"
                    size="sm"
                    variant="ghost"
                    className="shrink-0"
                    isPending={deletingKey === `comment-${comment.id}`}
                    onPress={() => void handleDelete('comment', comment.id)}
                  >
                    <TrashBin className="text-muted size-4" />
                  </ButtonIcon>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {commentsPage.total_pages > 1 ? (
          <Pagination
            currentPage={commentsPage.current_page}
            totalPages={commentsPage.total_pages}
            totalItems={commentsPage.total_items}
            itemsPerPage={commentsPage.items_per_page}
            isLoading={commentsLoading}
            onPageChange={(page) => void loadComments(page)}
          />
        ) : null}

        <Separator />
        {historyOpen ? (
          <div className="space-y-3">
            <div className="text-sm font-medium">Активность</div>
            {historyLoading && history.length === 0 ? (
              <div className="flex justify-center py-4">
                <Spinner size="sm" color="accent" />
              </div>
            ) : history.length === 0 ? (
              <div className="text-muted text-sm">Пока нет активности.</div>
            ) : (
              <ul className="space-y-3">
                {history.map((entry) => (
                  <li key={`h-${entry.id}`} className="flex gap-2 text-sm">
                    <ArrowRight className="text-muted mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="text-muted text-xs">
                        {entry.user?.name ?? '—'} · {entry.createdAt ? formatDateTimeHumanized(entry.createdAt) : '—'}
                      </span>
                      <div className="whitespace-pre-wrap"><WikiText text={describeHistoryEntry(entry)} /></div>
                      {entry.comment ? (
                        <div className="text-muted mt-0.5 text-xs whitespace-pre-wrap"><WikiText text={entry.comment} /></div>
                      ) : null}
                    </div>
                    {isAdmin ? (
                      <ButtonIcon
                        label="Удалить активность"
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                        isPending={deletingKey === `history-${entry.id}`}
                        onPress={() => void handleDelete('history', entry.id)}
                      >
                        <TrashBin className="text-muted size-4" />
                      </ButtonIcon>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {historyPage.total_pages > 1 ? (
              <Pagination
                currentPage={historyPage.current_page}
                totalPages={historyPage.total_pages}
                totalItems={historyPage.total_items}
                itemsPerPage={historyPage.items_per_page}
                isLoading={historyLoading}
                onPageChange={(page) => void loadHistory(page)}
              />
            ) : null}
          </div>
        ) : (
          <Button size="sm" variant="secondary" onPress={handleShowHistory}>
            Показать историю активности
          </Button>
        )}
      </Widget.Content>
    </Widget>
  );
}
