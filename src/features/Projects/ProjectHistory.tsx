'use client';

import { Clock, Xmark } from '@gravity-ui/icons';
import { Button, Spinner, useMediaQuery } from '@heroui/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { AppAside } from '@/features/AppSidebar/AppAside';
import { journalActionTitle } from '@/features/Projects/utils/journalTitle';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { formatDateTimeHumanized } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  closeProjectHistory,
  fetchProjectHistory,
  openProjectHistory,
  undoProjectJournal,
} from '@/redux/projects/thunks/history';
import type { ProjectJournalItem } from '@/types/features/projects';

const LG_MEDIA = '(min-width: 1024px)';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [contenteditable="true"]') != null;
}

export function useProjectJournalHotkey(projectId: number) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canUndo = isActionAllowed('card_edit', memberRole);

  useEffect(() => {
    if (!canUndo) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.code !== 'KeyZ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      void dispatch(undoProjectJournal(projectId));
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [canUndo, dispatch, projectId]);
}

export function ProjectHistoryToggle({ projectId }: { projectId: number }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const open = useAppSelector((state) => state.projects.historyView.open);
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const boardId = useAppSelector((state) => state.projects.view.currentBoardId);
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canUndo = isActionAllowed('card_edit', memberRole);

  const handlePress = () => {
    if (open) {
      dispatch(closeProjectHistory());
      return;
    }
    if (cardId != null && boardId != null) {
      router.replace(projectBoardPath(projectId, boardId), { scroll: false });
    }
    dispatch(openProjectHistory(projectId));
  };

  return (
    <Button
      size="sm"
      variant={open ? 'secondary' : 'ghost'}
      onPress={handlePress}
      aria-label="История проекта"
      aria-pressed={open}
      className="min-w-0"
    >
      <Clock className="size-4" />
      <span className="hidden sm:inline">История</span>
      {canUndo ? (
        <kbd className="border-separator text-muted ml-1 hidden rounded border px-1.5 text-[10px] sm:inline-flex">
          Ctrl+Z
        </kbd>
      ) : null}
    </Button>
  );
}

function journalDiffValue(action: string, value?: string) {
  if (!value) {
    if (action === 'card.updated.color' || action === 'column.updated.color') return 'без цвета';
    if (action === 'board.updated.done_column') return 'не выбрана';
    if (action === 'card.updated.due_date' || action === 'card.updated.priority') return 'не задан';
    return '—';
  }
  if (action === 'card.updated.priority') return i18n(value);
  return value;
}

function HistoryItem({ item }: { item: ProjectJournalItem }) {
  const hasDiff =
    Boolean(item.before || item.after) &&
    item.action !== 'label.added' &&
    item.action !== 'label.removed';
  const phrase = journalActionTitle(item.action, item.entityTitle, item.after);
  return (
    <li className="border-separator border-b py-2.5 last:border-b-0">
      {item.entityLink ? (
        <Link href={item.entityLink} className="text-foreground block text-sm leading-snug hover:underline">
          {phrase}
        </Link>
      ) : (
        <p className="text-foreground text-sm leading-snug">{phrase}</p>
      )}
      {hasDiff ? (
        <p className="text-muted mt-1 text-sm leading-snug">
          {journalDiffValue(item.action, item.before)} → {journalDiffValue(item.action, item.after)}
        </p>
      ) : null}
      <p className="text-muted mt-1 text-xs">
        {item.user?.name || 'Система'} · {formatDateTimeHumanized(item.createdAt)}
      </p>
    </li>
  );
}

export function ProjectHistoryPanel({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projects.historyView.projectId);
  const { items, loading, loadingMore, error, hasMore } = useAppSelector(
    (state) => state.projects.historyView,
  );
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canUndo = isActionAllowed('card_edit', memberRole);

  const handleLoadMore = () => {
    if (projectId == null || loadingMore) return;
    void dispatch(fetchProjectHistory(projectId, { append: true }));
  };

  return (
    <aside
      aria-label="История проекта"
      className="projects-detail-panel bg-background flex h-full min-h-0 flex-1 flex-col overflow-hidden overscroll-none"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 px-4 py-4">
        <div className="flex items-center gap-2">
          <ButtonIcon label="Закрыть историю" size="sm" variant="primary" onPress={onClose}>
            <Xmark className="size-4" />
          </ButtonIcon>
        </div>

        <h2 className="text-foreground text-md font-semibold">История</h2>

        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner size="sm" />
          </div>
        ) : null}

        {!loading && error != null ? <p className="text-danger text-sm">{i18n(error)}</p> : null}

        {!loading && !error && items.length === 0 ? (
          <p className="text-muted text-sm">Жестов пока нет.</p>
        ) : null}

        {!loading && items.length > 0 ? (
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {items.map((item) => (
              <HistoryItem key={item.id} item={item} />
            ))}
          </ul>
        ) : null}

        {hasMore ? (
          <Button
            className="self-center"
            isDisabled={loadingMore}
            size="sm"
            variant="ghost"
            onPress={handleLoadMore}
          >
            {loadingMore ? <Spinner color="current" size="sm" /> : 'Показать ещё'}
          </Button>
        ) : null}
      </div>
    </aside>
  );
}

/** Правая панель истории. На узком экране — оверлей, как у задачи. */
export function ProjectHistoryAside({ overlayOnMobile = false }: { overlayOnMobile?: boolean }) {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.projects.historyView.open);
  const isLg = useMediaQuery(LG_MEDIA);

  if (!open) return null;

  const panel = <ProjectHistoryPanel onClose={() => dispatch(closeProjectHistory())} />;

  if (overlayOnMobile && !isLg) {
    return (
      <div className="bg-background fixed inset-0 z-30 flex h-dvh min-h-0 flex-col overflow-hidden overscroll-none">
        {panel}
      </div>
    );
  }

  return (
    <AppAside decorativeResizeHandle={overlayOnMobile}>
      <div className="bg-background flex h-full min-h-0 flex-col overflow-hidden">{panel}</div>
    </AppAside>
  );
}
