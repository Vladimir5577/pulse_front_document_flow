'use client';

import { Button, Spinner, Table } from '@heroui/react';
import { Archive, ArrowRotateLeft, LayoutHeaderColumns, Plus, TrashBin } from '@gravity-ui/icons';
import Link from 'next/link';
import { useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { Pagination } from '@/components/Pagination';
import { toast } from '@/components/Toast';
import { DoneColumnSelect } from '@/features/Projects/components/DoneColumnSelect';
import { CreateBoardDialog } from '@/features/Projects/modals/CreateBoardDialog';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch } from '@/redux/hooks';
import { deleteProjectBoard, patchProjectBoardArchived } from '@/redux/projects/thunks/boards';
import type { ProjectBoard } from '@/types/features/projects';

const PAGE_SIZE = 10;

interface ProjectBoardsListProps {
  projectId: number;
  boards: ProjectBoard[];
  isProjectAdmin: boolean;
}

export function ProjectBoardsList({ projectId, boards, isProjectAdmin }: ProjectBoardsListProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deletingBoardId, setDeletingBoardId] = useState<number | null>(null);
  const [archivingBoardId, setArchivingBoardId] = useState<number | null>(null);
  const totalPages = Math.max(1, Math.ceil(boards.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageBoards = boards.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleDeleteBoard = async (board: ProjectBoard) => {
    if (deletingBoardId != null) return;

    const confirmed = await confirmDialog({
      title: 'Удалить доску?',
      message: `Доска «${board.title}» будет удалена со всеми колонками и задачами.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

    setDeletingBoardId(board.id);
    try {
      await dispatch(deleteProjectBoard(projectId, board.id));
      toast.success('Доска удалена');
    } catch {
      /* apiFetch already toasts */
    } finally {
      setDeletingBoardId(null);
    }
  };

  const handleArchiveToggle = async (board: ProjectBoard) => {
    if (deletingBoardId != null || archivingBoardId != null) return;

    const next = !board.archivedAt;
    setArchivingBoardId(board.id);
    try {
      await dispatch(patchProjectBoardArchived(projectId, board.id, next));
      toast.success(next ? 'Доска в архиве' : 'Доска снова активна');
    } catch {
      /* apiFetch already toasts */
    } finally {
      setArchivingBoardId(null);
    }
  };

  return (
    <>
      <div className="flex w-full flex-col gap-4">
        {isProjectAdmin ? (
          <div className="flex justify-end">
            <Button
              className="min-w-[210px]"
              variant="primary"
              onPress={() => setIsCreateOpen(true)}
            >
              <Plus className="size-4" />
              Добавить доску
            </Button>
          </div>
        ) : null}

        {boards.length === 0 ? (
          <p className="text-muted text-sm">
            {isProjectAdmin
              ? 'Нет досок в проекте.'
              : 'У вас пока нет назначенных задач. Доски появятся, когда вам их назначат.'}
          </p>
        ) : (
          <>
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Доски проекта" className="min-w-[1060px]">
                  <Table.Header
                    columns={[
                      { id: 'board', name: 'Название доски' },
                      { id: 'doneColumn', name: 'Автоперемещение задач (при отметке выполненной ✅)' },
                      { id: 'updated', name: 'Обновлено' },
                      ...(isProjectAdmin
                        ? [{ id: 'actions', name: 'Действия', className: 'w-[360px] text-end' }]
                        : []),
                    ]}
                  >
                    {(column) => (
                      <Table.Column
                        isRowHeader={column.id === 'board'}
                        className={'className' in column ? column.className : undefined}
                      >
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {pageBoards.map((board, index) => {
                      const href = projectBoardPath(projectId, board.id);
                      const isDeleting = deletingBoardId === board.id;
                      const isArchiving = archivingBoardId === board.id;
                      const rowBusy = deletingBoardId != null || archivingBoardId != null;

                      return (
                        <Table.Row
                          key={board.id}
                          id={String(board.id)}
                          className={index === pageBoards.length - 1 ? '[&_td]:border-b-0' : undefined}
                        >
                          <Table.Cell>
                            <div className="text-foreground flex min-w-0 items-center gap-3 font-medium">
                              <LayoutHeaderColumns className="text-accent size-5 shrink-0" />
                              {board.archivedAt ? (
                                <span className="truncate">{board.title}</span>
                              ) : (
                                <Link
                                  href={href}
                                  aria-label={`Открыть доску «${board.title}»`}
                                  className="truncate hover:underline"
                                >
                                  {board.title}
                                </Link>
                              )}
                            </div>
                          </Table.Cell>
                          <Table.Cell>
                            {isProjectAdmin ? (
                              <DoneColumnSelect projectId={projectId} board={board} />
                            ) : (
                              <span className="text-muted text-sm">
                                {board.doneColumnId != null ? 'Выбрана' : 'Не выбрана'}
                              </span>
                            )}
                          </Table.Cell>
                          <Table.Cell>
                            <span className="text-muted text-sm">
                              {formatDateTimeHumanized(board.updatedAt)}
                            </span>
                          </Table.Cell>
                          {isProjectAdmin ? (
                            <Table.Cell className="text-end">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  size="sm"
                                  variant="danger-soft"
                                  className="shrink-0"
                                  isDisabled={rowBusy}
                                  onPress={() => void handleDeleteBoard(board)}
                                >
                                  {isDeleting ? (
                                    <Spinner size="sm" color="current" />
                                  ) : (
                                    <TrashBin className="size-4" />
                                  )}
                                  Удалить
                                </Button>
                                <Button
                                  size="sm"
                                  variant={board.archivedAt ? 'primary' : 'secondary'}
                                  className="shrink-0"
                                  isDisabled={rowBusy}
                                  onPress={() => void handleArchiveToggle(board)}
                                >
                                  {isArchiving ? (
                                    <Spinner size="sm" color="current" />
                                  ) : board.archivedAt ? (
                                    <ArrowRotateLeft className="size-4" />
                                  ) : (
                                    <Archive className="size-4" />
                                  )}
                                  {board.archivedAt ? 'Сделать активной' : 'Архивировать'}
                                </Button>
                              </div>
                            </Table.Cell>
                          ) : null}
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>

            {totalPages > 1 ? (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={boards.length}
                itemsPerPage={PAGE_SIZE}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </div>

      <CreateBoardDialog
        projectId={projectId}
        isOpen={isCreateOpen}
        onOpenChange={setIsCreateOpen}
      />
    </>
  );
}
