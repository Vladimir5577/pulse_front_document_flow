'use client';

import { Clock } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';
import { journalActionTitle } from '@/features/Projects/utils/journalTitle';
import { formatDateTimeHumanized } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchBoardCardActivities } from '@/redux/taskView/thunks/activities';
import { resetCardActivities } from '@/redux/taskView/slices';
import type { ProjectJournalItem } from '@/types/features/projects';

function historyDiffValue(action: string, value?: string) {
  if (!value) {
    if (action === 'card.updated.color' || action === 'column.updated.color') return 'без цвета';
    if (action === 'card.updated.due_date' || action === 'card.updated.priority') return 'не задан';
    return '—';
  }
  if (action === 'card.updated.priority') return i18n(value);
  return value;
}

function HistoryChange({ item }: { item: ProjectJournalItem }) {
  const hasDiff =
    Boolean(item.before || item.after) &&
    item.action !== 'label.added' &&
    item.action !== 'label.removed';
  if (!hasDiff) return null;
  return (
    <p className="text-muted mt-0.5 text-xs">
      {historyDiffValue(item.action, item.before)} → {historyDiffValue(item.action, item.after)}
    </p>
  );
}

function CardHistoryItem({ item, n }: { item: ProjectJournalItem; n: number }) {
  const author = item.user?.name ?? 'Система';
  return (
    <li className="flex gap-2.5 py-2">
      <span className="text-muted bg-default mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full">
        <Clock className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className="text-foreground text-sm leading-snug">
          {n}. {journalActionTitle(item.action, item.entityTitle, item.after)}
        </p>
        <HistoryChange item={item} />
        <p className="text-muted mt-1 text-xs">
          {author} · {formatDateTimeHumanized(item.createdAt)}
        </p>
      </div>
    </li>
  );
}

export function EditInfoHistory() {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const { items, loading, loadingMore, error, hasMore } = useAppSelector(
    (state) => state.taskView.card.activities,
  );

  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [cardId]);

  const handleToggle = async () => {
    if (expanded) {
      setExpanded(false);
      dispatch(resetCardActivities());
      return;
    }

    setExpanded(true);

    if (cardId != null && !loading) {
      try {
        await dispatch(fetchBoardCardActivities(cardId));
      } catch {}
    }
  };

  const handleLoadMore = async () => {
    if (cardId == null || loadingMore) return;

    try {
      await dispatch(fetchBoardCardActivities(cardId, { append: true }));
    } catch {}
  };

  return (
    <div className="border-separator flex flex-col gap-2 border-t pt-4">
      <Button
        className="w-full justify-center"
        size="sm"
        variant="secondary"
        onPress={() => void handleToggle()}
      >
        <Clock className="size-4" />
        {expanded ? 'Скрыть историю' : 'Посмотреть историю'}
      </Button>

      {expanded ? (
        <div className="flex flex-col gap-1">
          {loading ? (
            <div className="flex justify-center py-4">
              <Spinner size="sm" />
            </div>
          ) : null}

          {!loading && error ? (
            <p className="text-danger text-sm">{error}</p>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <p className="text-muted py-2 text-sm">Событий по этой задаче пока нет.</p>
          ) : null}

          {!loading && items.length > 0 ? (
            <ul className="divide-separator divide-y">
              {items.map((item, i) => (
                <CardHistoryItem key={item.id} item={item} n={i + 1} />
              ))}
            </ul>
          ) : null}

          {hasMore ? (
            <Button
              className="self-center"
              isDisabled={loadingMore}
              size="sm"
              variant="ghost"
              onPress={() => void handleLoadMore()}
            >
              {loadingMore ? <Spinner color="current" size="sm" /> : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
