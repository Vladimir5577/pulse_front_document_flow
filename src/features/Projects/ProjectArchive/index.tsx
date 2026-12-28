'use client';

import { Archive, ArrowRotateLeft, FunnelXmark, TrashBin } from '@gravity-ui/icons';
import { Chip, Spinner, Table, useMediaQuery } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SortDescriptor } from 'react-aria-components';

import { BackLink } from '@/components/BackLink';
import { ButtonIcon } from '@/components/ButtonIcon';
import { ButtonLink } from '@/components/ButtonLink';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { ArchiveFilters } from '@/features/Projects/ProjectArchive/ArchiveFilters';
import { useArchiveUrl, useArchiveUrlSync } from '@/features/Projects/ProjectArchive/useArchiveUrl';
import { AppAside, APP_ASIDE_TASKS_DEFAULT_SIZE, APP_ASIDE_TASKS_WIDTH_KEY } from '@/features/AppSidebar/AppAside';
import { ProjectHistoryAside } from '@/features/Projects/ProjectHistory';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { TaskView } from '@/features/TaskView';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import {
  projectBoardArchivePath,
  projectBoardArchiveTaskPath,
  projectBoardPath,
} from '@/features/Projects/utils/projectViewPaths';
import { UsersTableSortColumnHeader } from '@/features/Users/UsersTableSortColumnHeader';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { archiveCardRemoved, resetArchiveView, resetProjectView } from '@/redux/projects/slices';
import { archiveBoardCard, closeTask, deleteBoardCard, openTask } from '@/redux/taskView/thunks/cards';
import { fetchProjectById } from '@/redux/projects/thunks/project';
import type { BoardArchiveOrder, BoardArchiveOrderBy } from '@/types/features/projects';
import { i18n } from '@/localization';

const LG_MEDIA = '(min-width: 1024px)';

type SortableColumnId = 'title' | 'column' | 'archivedAt' | 'createdAt' | 'completedAt';

const ORDER_BY_TO_COLUMN: Record<BoardArchiveOrderBy, SortableColumnId> = {
  title: 'title',
  column: 'column',
  archived_at: 'archivedAt',
  created_at: 'createdAt',
  completed_at: 'completedAt',
};

const COLUMN_TO_ORDER_BY: Record<SortableColumnId, BoardArchiveOrderBy> = {
  title: 'title',
  column: 'column',
  archivedAt: 'archived_at',
  createdAt: 'created_at',
  completedAt: 'completed_at',
};

const TABLE_COLUMNS = [
  { id: 'title', name: 'Задача', className: 'min-w-[200px]', sortable: true },
  { id: 'column', name: 'Колонка', className: 'min-w-[120px]', sortable: true },
  { id: 'assignee', name: 'Исполнители', className: 'min-w-[140px]', sortable: false },
  { id: 'completedBy', name: 'Выполнил', className: 'min-w-[140px]', sortable: false },
  { id: 'archivedBy', name: 'Архивировал(а)', className: 'min-w-[140px]', sortable: false },
  { id: 'createdAt', name: 'Время создания задачи', className: 'min-w-[140px]', sortable: true },
  { id: 'completedAt', name: 'Время выполнения', className: 'min-w-[140px]', sortable: true },
  { id: 'archivedAt', name: 'Время архивации', className: 'min-w-[140px]', sortable: true },
  { id: 'actions', name: '', className: 'w-[1%] text-end', sortable: false },
] as const;

interface ProjectArchiveProps {
  projectId: number;
  boardId: number;
  taskId?: number | null;
}

function truncateText(value: string | null, maxLength: number): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}…`;
}

function formatAssignees(assignees: { name: string }[] | null | undefined): string {
  if (!assignees?.length) return '—';
  return assignees.map((a) => a.name).filter(Boolean).join(', ') || '—';
}

export default function ProjectArchive({
  projectId,
  boardId,
  taskId: taskIdFromPath = null,
}: ProjectArchiveProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const isLg = useMediaQuery(LG_MEDIA);
  const {
    applyQuery,
    titleDraft,
    setTitleDraft,
    descriptionDraft,
    setDescriptionDraft,
    dateFrom,
    dateTo,
    handleDateFromChange,
    handleDateToChange,
    canResetFilters,
    hasAppliedFilters,
    resetFilters,
  } = useArchiveUrl();
  useArchiveUrlSync(projectId, boardId);

  const { data: project, loading: projectLoading, error: projectError } = useAppSelector(
    (state) => state.projects.view,
  );
  const cardId = useAppSelector((state) => state.taskView.card.cardId);
  const cardIdRef = useRef(cardId);
  const historyOpen = useAppSelector((state) => state.projects.historyView.open);
  const memberRole = project?.memberRole;
  const canManageArchive = isActionAllowed('card_delete', memberRole);

  const {
    cards,
    pagination,
    archivedCount,
    page,
    orderBy,
    order,
    loading,
    error,
  } = useAppSelector((state) => state.projects.archiveView);

  const [busyCardId, setBusyCardId] = useState<number | null>(null);

  const board = useMemo(
    () => project?.boards.find((item) => item.id === boardId) ?? null,
    [boardId, project?.boards],
  );

  const backHref = projectBoardPath(projectId, boardId);

  useEffect(() => {
    void dispatch(fetchProjectById(projectId, true));

    return () => {
      dispatch(resetArchiveView());
      dispatch(closeTask());
      dispatch(resetProjectView());
    };
  }, [dispatch, projectId, boardId]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      applyQuery({ page: nextPage });
    },
    [applyQuery],
  );

  const sortDescriptor = useMemo<SortDescriptor>(
    () => ({
      column: ORDER_BY_TO_COLUMN[orderBy],
      direction: order === 'DESC' ? 'descending' : 'ascending',
    }),
    [order, orderBy],
  );

  const handleSortChange = useCallback(
    (descriptor: SortDescriptor) => {
      const columnId = String(descriptor.column) as SortableColumnId;
      const nextOrderBy = COLUMN_TO_ORDER_BY[columnId];
      if (!nextOrderBy) return;

      const nextOrder: BoardArchiveOrder = descriptor.direction === 'descending' ? 'DESC' : 'ASC';
      applyQuery({ orderBy: nextOrderBy, order: nextOrder, page: 1 });
    },
    [applyQuery],
  );

  useEffect(() => {
    cardIdRef.current = cardId;
  }, [cardId]);

  useEffect(() => {
    if (taskIdFromPath != null) {
      if (taskIdFromPath !== cardIdRef.current) {
        void dispatch(openTask(taskIdFromPath));
      }
      return;
    }
    if (cardIdRef.current != null) {
      dispatch(closeTask());
    }
  }, [dispatch, taskIdFromPath]);

  const archiveUrl = useCallback(
    (nextTaskId: number | null) => {
      const base =
        nextTaskId != null
          ? projectBoardArchiveTaskPath(projectId, boardId, nextTaskId)
          : projectBoardArchivePath(projectId, boardId);
      const params = new URLSearchParams(searchParams.toString());
      params.delete('history');
      const query = params.toString();
      return query ? `${base}?${query}` : base;
    },
    [boardId, projectId, searchParams],
  );

  const handleOpenCard = (nextCardId: number) => {
    router.push(archiveUrl(nextCardId), { scroll: false });
  };

  const handleCloseCard = () => {
    if (taskIdFromPath != null) {
      router.push(archiveUrl(null), { scroll: false });
      return;
    }
    dispatch(closeTask());
  };

  const handleRestore = async (targetCardId: number, title: string) => {
    if (!canManageArchive) {
      showRightsDeniedModal(true);
      return;
    }

    const confirmed = await confirmDialog({
      title: 'Восстановить задачу?',
      message: `Задача «${title}» вернётся в свою колонку на доске.`,
      confirmLabel: 'Восстановить',
    });
    if (!confirmed) return;

    setBusyCardId(targetCardId);
    try {
      const result = await dispatch(archiveBoardCard(targetCardId));
      if (!result.isArchived) {
        dispatch(archiveCardRemoved(targetCardId));
        if (taskIdFromPath === targetCardId) {
          router.push(archiveUrl(null), { scroll: false });
        }
      }
    } finally {
      setBusyCardId(null);
    }
  };

  const handleDelete = async (targetCardId: number, title: string) => {
    if (!canManageArchive) {
      showRightsDeniedModal(true);
      return;
    }

    const confirmed = await confirmDialog({
      title: 'Удалить задачу?',
      message: `Задача «${title}» будет удалена без возможности восстановления.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setBusyCardId(targetCardId);
    try {
      await dispatch(deleteBoardCard(targetCardId));
      dispatch(archiveCardRemoved(targetCardId));
      if (taskIdFromPath === targetCardId) {
        router.push(archiveUrl(null), { scroll: false });
      }
    } finally {
      setBusyCardId(null);
    }
  };

  const totalPages = pagination?.totalPages ?? 1;
  const currentPage = pagination?.currentPage ?? page;
  const totalItems = pagination?.total ?? 0;
  const itemsPerPage = pagination?.limit ?? 10;

  if (projectLoading && !project) {
    return (
      <div className="analytics-layout flex min-h-full min-w-0 flex-1 flex-col items-center justify-center p-2 md:p-6">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (projectError || !project || project.id !== projectId) {
    return <div className="p-2 md:p-6">{projectError ? i18n(projectError) : 'Проект не найден'}</div>;
  }

  if (!board) {
    return <>
      <ProjectsNavbar
        projectId={project.id}
        projectName={project.name}
        projectDescription={project.description}
      />
      <div className="analytics-layout flex min-h-[calc(100dvh-4rem)] p-2 md:p-6">Доска не найдена</div>
    </>;
  }

  // Ниже lg правой панели нет (asideMobile="hidden") — деталь на весь экран.
  // h-dvh: на страницах проекта хидер приложения пустой, его рисует ProjectsNavbar.
  if (!isLg && !historyOpen && cardId != null) {
    return (
      <div className="bg-background flex h-dvh min-h-0 flex-col overflow-hidden">
        <TaskView onClose={handleCloseCard} />
      </div>
    );
  }

  return (
    <>
      <ProjectsNavbar
        projectId={project.id}
        projectName={project.name}
        projectDescription={project.description}
      />
      <div className="analytics-layout flex min-h-[calc(100dvh-4rem)] min-w-0 flex-1 flex-col gap-4 p-2 md:p-6">
        <div className="flex flex-col gap-2">
          <div className="pb-5">
            <BackLink title="Назад к доске" href={backHref} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-foreground flex items-center gap-2 text-lg font-semibold md:text-xl">
              <Archive className="size-5 shrink-0" />
              <span>Архив доски: {board.title}</span>
            </h2>
            <Chip size="sm" variant="secondary">
              Всего: {archivedCount}
            </Chip>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 p-0">
          <ArchiveFilters
            title={titleDraft}
            description={descriptionDraft}
            dateFrom={dateFrom}
            dateTo={dateTo}
            canReset={canResetFilters}
            onTitleChange={setTitleDraft}
            onDescriptionChange={setDescriptionDraft}
            onDateFromChange={handleDateFromChange}
            onDateToChange={handleDateToChange}
            onReset={resetFilters}
          />

          {error ? (
            <div className="text-danger text-sm" role="alert">
              {i18n(error)}
            </div>
          ) : null}

          {loading && cards.length === 0 ? (
            <div className="flex min-h-48 flex-1 items-center justify-center">
              <Spinner size="lg" color="accent" />
            </div>
          ) : cards.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  {hasAppliedFilters ? (
                    <FunnelXmark className="size-6" />
                  ) : (
                    <Archive className="size-6" />
                  )}
                </EmptyState.Media>
                <EmptyState.Title>
                  {hasAppliedFilters ? 'Задачи не найдены' : 'В архиве нет задач'}
                </EmptyState.Title>
                <EmptyState.Description>
                  {hasAppliedFilters
                    ? 'По текущим фильтрам задачи отсутствуют. Попробуйте изменить условия поиска.'
                    : 'Архивированные задачи этой доски появятся здесь.'}
                </EmptyState.Description>
              </EmptyState.Header>
              {hasAppliedFilters ? (
                <EmptyState.Content>
                  <ButtonLink onPress={resetFilters}>Сбросить фильтры</ButtonLink>
                </EmptyState.Content>
              ) : null}
            </EmptyState>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content
                  aria-label="Архив задач"
                  className="min-w-[720px]"
                  sortDescriptor={sortDescriptor}
                  onSortChange={handleSortChange}
                >
                  <Table.Header columns={[...TABLE_COLUMNS]}>
                    {(column) => {
                      const sortable = column.sortable === true;

                      return (
                        <Table.Column
                          id={column.id}
                          isRowHeader={column.id === 'title'}
                          allowsSorting={sortable}
                          className={column.className}
                        >
                          {sortable
                            ? ({ sortDirection }) => (
                              <UsersTableSortColumnHeader
                                label={column.name}
                                sortDirection={sortDirection}
                              />
                            )
                            : column.name}
                        </Table.Column>
                      );
                    }}
                  </Table.Header>
                  <Table.Body items={cards}>
                    {(card) => {
                      const descriptionPreview = truncateText(card.description, 100);
                      const isBusy = busyCardId === card.id;

                      return (
                        <Table.Row
                          id={String(card.id)}
                          className="cursor-pointer hover:bg-default/30"
                          onAction={() => handleOpenCard(card.id)}
                        >
                          <Table.Cell className="max-w-0">
                            <div className="truncate font-medium">{card.title}</div>
                            {descriptionPreview ? (
                              <div className="text-muted mt-0.5 line-clamp-2 text-xs">{descriptionPreview}</div>
                            ) : null}
                          </Table.Cell>
                          <Table.Cell>
                            <Chip size="sm" variant="secondary">
                              {card.columnTitle}
                            </Chip>
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {formatAssignees(card.assignees)}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {card.completedBy?.name || '—'}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {card.archivedBy?.name || '—'}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {formatDateTimeHumanized(card.createdAt)}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {formatDateTimeHumanized(card.completedAt)}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {formatDateTimeHumanized(card.archivedAt)}
                          </Table.Cell>
                          <Table.Cell className="text-end">
                            <div
                              className="flex justify-end gap-1"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <ButtonIcon
                                label={'Удалить задачу'}
                                size="sm"
                                variant="ghost"
                                isDisabled={isBusy}
                                onPress={() => void handleDelete(card.id, card.title)}
                              >
                                <TrashBin className="size-4" />
                              </ButtonIcon>
                              <ButtonIcon
                                label={'Восстановить задачу из архива'}
                                size="sm"
                                variant="ghost"
                                isDisabled={isBusy}
                                onPress={() => void handleRestore(card.id, card.title)}
                              >
                                {isBusy ? (
                                  <Spinner size="sm" color="current" />
                                ) : (
                                  <ArrowRotateLeft className="size-4" />
                                )}
                              </ButtonIcon>
                            </div>
                          </Table.Cell>
                        </Table.Row>
                      );
                    }}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}

          {totalPages > 1 ? (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              isLoading={loading}
              onPageChange={handlePageChange}
            />
          ) : null}
        </div>
      </div>
      {historyOpen ? (
        <ProjectHistoryAside overlayOnMobile />
      ) : cardId != null ? (
        <AppAside widthKey={APP_ASIDE_TASKS_WIDTH_KEY} defaultSize={APP_ASIDE_TASKS_DEFAULT_SIZE}>
          <div className="bg-background flex h-full min-h-0 flex-col overflow-hidden">
            <TaskView onClose={handleCloseCard} />
          </div>
        </AppAside>
      ) : null}
    </>
  );
}
