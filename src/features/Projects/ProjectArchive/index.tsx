'use client';

import { Archive, ArrowRotateLeft, TrashBin } from '@gravity-ui/icons';
import { Chip, Spinner, Table } from '@heroui/react';
import { EmptyState } from '@heroui-pro/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SortDescriptor } from 'react-aria-components';

import { BackLink } from '@/components/BackLink';
import { ButtonIcon } from '@/components/ButtonIcon';
import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { ArchiveFilters } from '@/features/Projects/ProjectArchive/ArchiveFilters';
import { useArchiveAutoFilter } from '@/features/Projects/ProjectArchive/useArchiveAutoFilter';
import { ProjectsNavbar } from '@/features/Projects/ProjectsNavbar';
import { EditDialog } from '@/features/Projects/ProjectView/Kanban/KanbanCard/EditDialog';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { UsersTableSortColumnHeader } from '@/features/Users/UsersTableSortColumnHeader';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { archiveCardRemoved, resetArchiveView } from '@/redux/projects/slices';
import { archiveBoardCard, deleteBoardCard, openBoardCard } from '@/redux/projects/thunks/cards';
import {
  applyBoardArchiveSort,
  fetchBoardArchive,
} from '@/redux/projects/thunks/archive';
import { fetchProjectById } from '@/redux/projects/thunks/project';
import type {
  BoardArchiveFilters,
  BoardArchiveOrder,
  BoardArchiveOrderBy,
} from '@/types/features/projects';
import { i18n } from '@/localization';

type SortableColumnId = 'title' | 'column' | 'archivedAt' | 'assignee' | 'createdAt';

const ORDER_BY_TO_COLUMN: Record<BoardArchiveOrderBy, SortableColumnId> = {
  title: 'title',
  column: 'column',
  archived_at: 'archivedAt',
  assignee: 'assignee',
  created_at: 'createdAt',
};

const COLUMN_TO_ORDER_BY: Record<SortableColumnId, BoardArchiveOrderBy> = {
  title: 'title',
  column: 'column',
  archivedAt: 'archived_at',
  assignee: 'assignee',
  createdAt: 'created_at',
};

const TABLE_COLUMNS = [
  { id: 'title', name: 'Задача', className: 'min-w-[200px]', sortable: true },
  { id: 'column', name: 'Колонка', className: 'min-w-[120px]', sortable: true },
  { id: 'assignee', name: 'Исполнитель', className: 'min-w-[140px]', sortable: true },
  { id: 'createdAt', name: 'Время создания задачи', className: 'min-w-[140px]', sortable: true },
  { id: 'archivedAt', name: 'Время архивации', className: 'min-w-[140px]', sortable: true },
  { id: 'actions', name: '', className: 'w-[1%] text-end', sortable: false },
] as const;

interface ProjectArchiveProps {
  projectId: number;
  boardId: number;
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

export default function ProjectArchive({ projectId, boardId }: ProjectArchiveProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();

  const { data: project, loading: projectLoading, error: projectError } = useAppSelector(
    (state) => state.projects.view,
  );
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

  const {
    titleDraft,
    setTitleDraft,
    descriptionDraft,
    setDescriptionDraft,
    dateFrom,
    dateTo,
    handleDateFromChange,
    handleDateToChange,
  } = useArchiveAutoFilter(projectId, boardId);

  const board = useMemo(
    () => project?.boards.find((item) => item.id === boardId) ?? null,
    [boardId, project?.boards],
  );

  const backHref = projectBoardPath(projectId, boardId);

  const loadArchive = useCallback(
    (nextPage?: number, nextFilters?: BoardArchiveFilters) => {
      void dispatch(
        fetchBoardArchive({
          projectId,
          boardId,
          page: nextPage,
          filters: nextFilters,
        }),
      );
    },
    [boardId, dispatch, projectId],
  );

  useEffect(() => {
    void dispatch(fetchProjectById(projectId));
    loadArchive(1);

    return () => {
      dispatch(resetArchiveView());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, projectId, boardId]);

  const handlePageChange = (nextPage: number) => {
    loadArchive(nextPage);
  };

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
      dispatch(applyBoardArchiveSort(nextOrderBy, nextOrder));
      void dispatch(
        fetchBoardArchive({
          projectId,
          boardId,
          page: 1,
          orderBy: nextOrderBy,
          order: nextOrder,
        }),
      );
    },
    [boardId, dispatch, projectId],
  );

  const handleOpenCard = (cardId: number) => {
    void dispatch(openBoardCard(cardId));
  };

  const handleRestore = async (cardId: number, title: string) => {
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

    setBusyCardId(cardId);
    try {
      const result = await dispatch(archiveBoardCard(cardId));
      if (!result.isArchived) {
        dispatch(archiveCardRemoved(cardId));
      }
    } finally {
      setBusyCardId(null);
    }
  };

  const handleDelete = async (cardId: number, title: string) => {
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

    setBusyCardId(cardId);
    try {
      await dispatch(deleteBoardCard(cardId));
      dispatch(archiveCardRemoved(cardId));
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
      <ProjectsNavbar projectId={project.id} projectName={project.name} />
      <div className="analytics-layout flex min-h-[calc(100dvh-4rem)] p-2 md:p-6">Доска не найдена</div>
    </>;
  }

  return (
    <>
      <ProjectsNavbar projectId={project.id} projectName={project.name} />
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

        <div className="flex flex-col gap-4 p-0">
          <ArchiveFilters
            title={titleDraft}
            description={descriptionDraft}
            dateFrom={dateFrom}
            dateTo={dateTo}
            onTitleChange={setTitleDraft}
            onDescriptionChange={setDescriptionDraft}
            onDateFromChange={handleDateFromChange}
            onDateToChange={handleDateToChange}
          />

          {error ? (
            <div className="text-danger text-sm" role="alert">
              {i18n(error)}
            </div>
          ) : null}

          {loading && cards.length === 0 ? (
            <div className="flex justify-center py-16">
              <Spinner size="lg" color="accent" />
            </div>
          ) : cards.length === 0 ? (
            <EmptyState>
              <EmptyState.Header>
                <EmptyState.Media variant="icon">
                  <Archive className="size-6" />
                </EmptyState.Media>
                <EmptyState.Title>В архиве нет задач</EmptyState.Title>
                <EmptyState.Description>
                  Архивированные задачи этой доски появятся здесь.
                </EmptyState.Description>
              </EmptyState.Header>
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
                            {formatDateTimeHumanized(card.createdAt)}
                          </Table.Cell>
                          <Table.Cell className="text-muted text-sm">
                            {formatDateTimeHumanized(card.archivedAt)}
                          </Table.Cell>
                          <Table.Cell className="text-end">
                            {canManageArchive ? (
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
                            ) : null}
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
      <EditDialog />
    </>
  );
}
