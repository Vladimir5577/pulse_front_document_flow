'use client';

import { ArrowRotateRight, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, ListBox, SearchField, Select, Spinner, useMediaQuery } from '@heroui/react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { ButtonIcon } from '@/components/ButtonIcon';
import { AppAside, APP_ASIDE_TASKS_DEFAULT_SIZE, APP_ASIDE_TASKS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { formatProjectMemberName } from '@/features/Projects/ProjectEdit/utils';
import {
  historyDiffLine,
  historyDiffNames,
  type HistoryDiffNames,
} from '@/features/Projects/utils/historyDiff';
import { historyActionTitle } from '@/features/Projects/utils/historyTitle';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { formatDateTimeHumanized } from '@/lib/utils';
import { i18n } from '@/localization';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { historyViewFiltersSet } from '@/redux/projects/slices';
import {
  closeProjectHistory,
  fetchProjectHistory,
  undoProjectHistory,
} from '@/redux/projects/thunks/history';
import type { ProjectHistoryItem } from '@/types/features/projects';

const LG_MEDIA = '(min-width: 1024px)';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select, [contenteditable="true"]') != null;
}

export function useProjectHistoryHotkey(projectId: number) {
  const dispatch = useAppDispatch();
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canUndo = isActionAllowed('card_edit', memberRole);
  const pending = useRef(false);

  useEffect(() => {
    if (!canUndo) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.code !== 'KeyZ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.repeat || pending.current) return;
      pending.current = true;
      void Promise.resolve(dispatch(undoProjectHistory(projectId))).finally(() => {
        pending.current = false;
      });
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [canUndo, dispatch, projectId]);
}

function HistoryItem({
  item,
  n,
  names,
}: {
  item: ProjectHistoryItem;
  n: number;
  names: HistoryDiffNames;
}) {
  const phrase = historyActionTitle(item.action, item.entityTitle, item.after, item.isChild);
  const diff = historyDiffLine(item.action, item.before, item.after, names);
  return (
    <li className="border-separator border-b py-2.5 last:border-b-0">
      {item.entityLink ? (
        <Link href={item.entityLink} className="text-foreground block text-sm leading-snug hover:underline">
          {n}. {phrase}
        </Link>
      ) : (
        <p className="text-foreground text-sm leading-snug">
          {n}. {phrase}
        </p>
      )}
      {diff ? <p className="text-muted mt-1 text-sm leading-snug">{diff}</p> : null}
      <p className="text-muted mt-1 text-xs">
        {item.user?.name || 'Система'} · {formatDateTimeHumanized(item.createdAt)}
      </p>
    </li>
  );
}

export function ProjectHistoryPanel({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const projectId = useAppSelector((state) => state.projects.historyView.projectId);
  const members = useAppSelector((state) => state.projects.view.data?.members ?? []);
  const columns = useAppSelector((state) => state.projects.boardView.data?.columns ?? []);
  const names = historyDiffNames(members, columns);
  const { items, loading, loadingMore, error, hasMore, userId, titleQuery } = useAppSelector(
    (state) => state.projects.historyView,
  );
  const [titleDraft, setTitleDraft] = useState(titleQuery);
  const hasFilters = userId != null || titleQuery.trim() !== '';

  useEffect(() => {
    setTitleDraft(titleQuery);
  }, [titleQuery]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (titleDraft === titleQuery) return;
      dispatch(historyViewFiltersSet({ titleQuery: titleDraft }));
      if (projectId != null) void dispatch(fetchProjectHistory(projectId));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [dispatch, projectId, titleDraft, titleQuery]);

  const refetch = () => {
    if (projectId == null) return;
    void dispatch(fetchProjectHistory(projectId));
  };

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

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-foreground text-base font-semibold">История</h2>
          <Button
            size="sm"
            variant="ghost"
            isDisabled={loading}
            onPress={refetch}
            aria-label="Обновить"
          >
            <ArrowRotateRight className="size-4" />
            Обновить
          </Button>
        </div>

        <div className="flex flex-col gap-2">
          <SearchField
            aria-label="Поиск по названию"
            className="w-full"
            value={titleDraft}
            onChange={setTitleDraft}
          >
            <SearchField.Group className="w-full">
              <SearchField.SearchIcon />
              <SearchField.Input className="w-full" placeholder="Название объекта в истории" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <Select
            className="w-full"
            placeholder="Все авторы"
            value={userId != null ? String(userId) : null}
            onChange={(next: Key | null) => {
              const raw = next ? String(next) : '';
              const nextUserId = raw && raw !== 'all' ? Number(raw) : null;
              dispatch(historyViewFiltersSet({ userId: Number.isFinite(nextUserId) ? nextUserId : null }));
              refetch();
            }}
            aria-label="Автор"
          >
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id="all" textValue="Все авторы">
                  Все авторы
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {members.map((member) => {
                  if (member.userId == null) return null;
                  const label = formatProjectMemberName(member);
                  return (
                    <ListBox.Item key={member.userId} id={String(member.userId)} textValue={label}>
                      {label}
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  );
                })}
              </ListBox>
            </Select.Popover>
          </Select>
        </div>

        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner color="accent" size="lg" />
          </div>
        ) : null}

        {!loading && error != null ? <p className="text-danger text-sm">{i18n(error)}</p> : null}

        {!loading && !error && items.length === 0 ? (
          <p className="text-muted text-sm">{hasFilters ? 'Ничего не найдено.' : 'Жестов пока нет.'}</p>
        ) : null}

        {!loading && items.length > 0 ? (
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {items.map((item, i) => (
              <HistoryItem key={item.id} item={item} n={i + 1} names={names} />
            ))}
          </ul>
        ) : null}

        {!loading && hasMore ? (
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
    <AppAside
      decorativeResizeHandle={overlayOnMobile}
      widthKey={APP_ASIDE_TASKS_WIDTH_KEY}
      defaultSize={APP_ASIDE_TASKS_DEFAULT_SIZE}
    >
      <div className="bg-background flex h-full min-h-0 flex-col overflow-hidden">{panel}</div>
    </AppAside>
  );
}
