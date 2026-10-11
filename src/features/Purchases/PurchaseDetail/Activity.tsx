'use client';

import { ArrowRight, Comment as CommentIcon } from '@gravity-ui/icons';
import { Button, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { WikiText } from '@/components/WikiText';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { addPurchaseComment, fetchPurchaseDetail } from '@/redux/purchases/purchasesThunk';
import type { PurchaseDetail, PurchaseHistoryEntry } from '@/types/features/purchases';

interface ActivityProps {
  detail: PurchaseDetail;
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
    // Записи, сделанные до появления кода события
    return movedStatus ? `${from.label} → ${entry.toStatus.label}` : entry.toStatus.label;
  }

  return movedStatus
    ? `${entry.action.label} · ${from.label} → ${entry.toStatus.label}`
    : entry.action.label;
}

function buildActivityFeed(detail: PurchaseDetail): FeedEntry[] {
  const history: FeedEntry[] = detail.history.map((entry) => ({
    key: `h-${entry.id}`,
    kind: 'history',
    authorName: entry.user?.name ?? '—',
    text: describeHistoryEntry(entry),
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

export function Activity({ detail, purchaseId }: ActivityProps) {
  const dispatch = useAppDispatch();
  const [commentText, setCommentText] = useState('');
  const [commentSaving, setCommentSaving] = useState(false);
  const [createdCommentId, setCreatedCommentId] = useState<number | null>(null);
  const commentSavingRef = useRef(false);
  const feed = useMemo(() => buildActivityFeed(detail), [detail]);

  const handleAddComment = useCallback(async () => {
    const text = commentText.trim();
    if ((!text && createdCommentId === null) || commentSavingRef.current) {
      return;
    }
    commentSavingRef.current = true;
    setCommentSaving(true);
    try {
      if (createdCommentId === null) {
        const comment = await dispatch(addPurchaseComment(purchaseId, text));
        setCreatedCommentId(comment.id);
        setCommentText('');
        toast.success('Комментарий добавлен');
      }
      try {
        await dispatch(fetchPurchaseDetail(purchaseId));
      } catch {
        toast.error('Не удалось обновить активность', {
          description: 'Комментарий сохранён. Повторите обновление.',
        });
        return;
      }
      setCreatedCommentId(null);
    } catch {
      // apiFetch показывает toast
    } finally {
      commentSavingRef.current = false;
      setCommentSaving(false);
    }
  }, [commentText, createdCommentId, dispatch, purchaseId]);

  return (
    <Widget className="w-full">
      <Widget.Header>
        <Widget.Title>Активность</Widget.Title>
      </Widget.Header>
      <Widget.Content className="space-y-4">
        {detail.actions.canComment ? (
          <div className="space-y-2">
            <TextField aria-label="Комментарий">
              <TextArea
                disabled={commentSaving || createdCommentId !== null}
                rows={3}
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Написать комментарий"
              />
            </TextField>
            <Button
              size="sm"
              variant="primary"
              isDisabled={!commentText.trim() && createdCommentId === null}
              isPending={commentSaving}
              onPress={() => void handleAddComment()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  {createdCommentId === null ? 'Комментировать' : 'Обновить активность'}
                </>
              )}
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
                  <div className="whitespace-pre-wrap"><WikiText text={entry.text} /></div>
                  {entry.comment ? (
                    <div className="text-muted mt-0.5 text-xs whitespace-pre-wrap"><WikiText text={entry.comment} /></div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Widget.Content>
    </Widget>
  );
}
