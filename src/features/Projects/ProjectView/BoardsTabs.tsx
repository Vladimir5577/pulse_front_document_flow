'use client';

import { Button, Tabs, Tooltip } from '@heroui/react';
import { Plus } from '@gravity-ui/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ButtonIcon } from '@/components/ButtonIcon';
import { projectBoardsReplaced, setCurrentBoardId } from '@/redux/projects/projectsSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { patchProjectBoardPosition } from '@/redux/projects/projectsThunkBoards';
import { BoardsTabsMenu } from './BoardsTabsMenu';
import { CreateBoardDialog } from '../modals/CreateBoardDialog';
import { BoardMoveButtons } from './BoardMoveButtons';
import { BoardTabsScrollShadow } from './BoardTabsScrollShadow';
import { KanbanCommand } from './Kanban/KanbanCommand';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { commitBoardReorder, sortBoards } from '../utils/boardReorder';
import { cn } from '@/lib/utils';

export function BoardsTabs() {
  const dispatch = useAppDispatch();
  const project = useAppSelector((state) => state.projects.view.data);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const projectId = project?.id ?? null;
  const boards = useMemo(
    () => sortBoards(project?.boards ?? []),
    [project?.boards],
  );

  useEffect(() => {
    if (!boards.length) {
      if (currentBoardId !== null) {
        dispatch(setCurrentBoardId(null));
      }
      return;
    }
    if (!currentBoardId || !boards.some((b) => b.id === currentBoardId)) {
      dispatch(setCurrentBoardId(boards[0].id));
    }
  }, [boards, currentBoardId, dispatch]);

  const canAddBoard = isActionAllowed('board_add', project?.memberRole);

  const openCreateModal = () => {
    if (projectId == null) return;
    if (!canAddBoard) {
      showRightsDeniedModal(true);
      return;
    }
    setIsCreateModalOpen(true);
  };

  const handleMoveBoard = useCallback(
    (boardId: number, direction: 'left' | 'right') => {
      if (projectId == null) return;
      const index = boards.findIndex((board) => board.id === boardId);
      if (index === -1) return;

      const newIndex = direction === 'left' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= boards.length) return;

      const result = commitBoardReorder(boards, boardId, newIndex);
      if (!result) return;

      dispatch(projectBoardsReplaced(result.boards));
      void dispatch(patchProjectBoardPosition(projectId, boardId, result.newPosition));
    },
    [boards, dispatch, projectId],
  );

  if (projectId == null) {
    return null;
  }

  if (boards.length === 0) {
    return (
      <>
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted text-sm">В проекте пока нет досок.</p>
          <Button size="sm" variant="primary" onPress={openCreateModal}>
            <Plus className="size-4" />
            Добавить доску
          </Button>
        </div>
        <CreateBoardDialog
          projectId={projectId}
          isOpen={isCreateModalOpen}
          onOpenChange={setIsCreateModalOpen}
        />
      </>
    );
  }

  const selectedBoardId =
    currentBoardId != null && boards.some((board) => board.id === currentBoardId)
      ? currentBoardId
      : boards[0].id;

  return (
    <>
      <div className="projects-board-toolbar flex shrink-0 items-center gap-2 rounded-xl px-3 pb-2 pt-2">
        <Tabs
          className="min-w-0 flex-1"
          orientation="horizontal"
          selectedKey={String(selectedBoardId)}
          variant="secondary"
          onSelectionChange={(key) => {
            if (key === null || key === undefined || key === 'add-board') return;
            dispatch(setCurrentBoardId(Number(key)));
          }}
        >
          <Tabs.ListContainer className="min-w-0">
            <BoardTabsScrollShadow contentKey={boards.length}>
              <Tabs.List
                aria-label="Доски проекта"
                className="w-max min-w-full flex-row flex-nowrap gap-8 rounded-none border-b border-border !overflow-x-visible !overflow-y-visible !bg-transparent !p-0"
              >
                {boards.map((board, index) => (
                  <Tabs.Tab
                    key={board.id}
                    id={String(board.id)}
                    className="group relative inline-flex w-fit min-w-[150px] max-w-[150px] shrink-0 items-center justify-between gap-1 overflow-visible px-2 hover:!text-foreground hover:!opacity-100"
                  >
                    <BoardMoveButtons
                      canMoveLeft={index > 0}
                      canMoveRight={index < boards.length - 1}
                      onMoveLeft={() => handleMoveBoard(board.id, 'left')}
                      onMoveRight={() => handleMoveBoard(board.id, 'right')}
                      isActiveBoard={selectedBoardId === board.id}
                    />
                    <Tooltip delay={300} isDisabled={board.title.length < 14}>
                      <Tooltip.Trigger
                        aria-label={board.title}
                        className="min-w-0 flex-1 cursor-pointer"
                        render={(props) => (
                          <span {...props} className={cn('block min-w-0 truncate', props.className)} />
                        )}
                      >
                        {board.title}
                      </Tooltip.Trigger>
                      <Tooltip.Content placement="top">{board.title}</Tooltip.Content>
                    </Tooltip>
                    <BoardsTabsMenu
                      board={board}
                      projectId={projectId}
                      isBusy={isCreateModalOpen}
                      isSelected={board.id === selectedBoardId}
                    />
                    <Tabs.Indicator />
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </BoardTabsScrollShadow>
          </Tabs.ListContainer>
        </Tabs>
        <ButtonIcon
          label="Добавить доску"
          size="sm"
          className="ml-3 size-[22px] min-h-[22px] min-w-[22px] p-0"
          variant="outline"
          onPointerDown={(event) => event.stopPropagation()}
          onPress={openCreateModal}
        >
          <Plus className="size-3" />
        </ButtonIcon>
        <KanbanCommand />
      </div>
      <CreateBoardDialog
        projectId={projectId}
        isOpen={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
      />
    </>
  );
}
