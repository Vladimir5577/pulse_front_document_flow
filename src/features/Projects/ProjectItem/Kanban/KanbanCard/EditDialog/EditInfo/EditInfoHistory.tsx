'use client';

import { Clock } from '@gravity-ui/icons';
import { Button, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchBoardCardActivities } from '@/redux/projects/projectsThunkActivities';
import { resetCardActivities } from '@/redux/projects/projectsSlice';
import type { BoardCardActivity } from '@/types/features/projects';

function hasValue(value: string | null | undefined): value is string {
  return value !== null && value !== undefined && value !== '';
}

function ActivityChange({ activity }: { activity: BoardCardActivity }) {
  const hasOld = hasValue(activity.oldValue);
  const hasNew = hasValue(activity.newValue);

  if (hasOld && hasNew) {
    return (
      <p className="text-muted mt-0.5 text-xs">
        <span className="line-through opacity-70">{activity.oldValue}</span>
        <span className="mx-1.5">→</span>
        <span>{activity.newValue}</span>
      </p>
    );
  }

  if (hasNew) {
    return <p className="text-muted mt-0.5 text-xs">{activity.newValue}</p>;
  }

  if (hasOld) {
    return <p className="text-muted mt-0.5 text-xs">{activity.oldValue}</p>;
  }

  return null;
}

function ActivityHistoryItem({ activity }: { activity: BoardCardActivity }) {
  const author = activity.user?.name ?? 'Система';

  return (
    <li className="flex gap-2.5 py-2">
      <span className="text-muted bg-default mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full">
        <Clock className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 overflow-hidden">
        <p className="text-foreground text-sm leading-snug">{activity.label}</p>
        <ActivityChange activity={activity} />
        <p className="text-muted mt-1 text-xs">
          {author} · {formatDateTimeHumanized(activity.createdAt)}
        </p>
      </div>
    </li>
  );
}

export function EditInfoHistory() {
  const dispatch = useAppDispatch();
  const cardId = useAppSelector((state) => state.projects.cardView.cardId);
  const { items, loading, loadingMore, error, hasMore } = useAppSelector(
    (state) => state.projects.cardView.activities,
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
              {items.map((activity, index) => (
                <ActivityHistoryItem
                  key={`${activity.type}-${activity.createdAt ?? 'unknown'}-${index}`}
                  activity={activity}
                />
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
