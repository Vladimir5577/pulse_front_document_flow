'use client';

import { Button, Spinner, Tabs } from '@heroui/react';
import { Plus } from '@gravity-ui/icons';
import { useEffect, useMemo, useState } from 'react';
import { setCurrentBoardId } from '@/redux/projects/projectsSlice';
import { createProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { BoardsTabsMenu } from './BoardsTabsMenu';
// TODO(kanban-tabs): временно отключено перемещение вкладок досок.
// Для возврата функционала раскомментировать импорты ниже и блок handleMoveBoard/render кнопок.
// import { BoardMoveButtons } from './BoardMoveButtons';
// import { commitBoardReorder, sortBoards } from './utils/boardReorder';

function randomBoardTitle(): string {
  return `Доска ${Math.random().toString(36).slice(2, 8)}`;
}

export function BoardsTabs() {
  const dispatch = useAppDispatch();
  const project = useAppSelector((state) => state.projects.view.data);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const [creatingBoard, setCreatingBoard] = useState(false);

  const projectId = project?.id ?? null;
  const boards = useMemo(() => project?.boards ?? [], [project?.boards]);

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

  const handleAddBoard = async () => {
    if (projectId == null || creatingBoard) return;

    setCreatingBoard(true);
    try {
      const board = await dispatch(createProjectBoard(projectId, randomBoardTitle()));
      if (board?.id != null) {
        dispatch(setCurrentBoardId(board.id));
      }
    } finally {
      setCreatingBoard(false);
    }
  };

  // TODO(kanban-tabs): временно отключено перемещение вкладок досок.
  // const handleMoveBoard = useCallback(
  //   (boardId: number, direction: 'left' | 'right') => {
  //     if (projectId == null) return;
  //     const index = boards.findIndex((board) => board.id === boardId);
  //     if (index === -1) return;
  //
  //     const newIndex = direction === 'left' ? index - 1 : index + 1;
  //     if (newIndex < 0 || newIndex >= boards.length) return;
  //
  //     const result = commitBoardReorder(boards, boardId, newIndex);
  //     if (!result) return;
  //
  //     const previousBoards = boards;
  //     dispatch(projectBoardsReplaced(result.boards));
  //
  //     void dispatch(patchProjectBoardPosition(projectId, boardId, result.newPosition)).catch(() => {
  //       dispatch(projectBoardsReplaced(previousBoards));
  //     });
  //   },
  //   [boards, dispatch, projectId],
  // );

  if (boards.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted text-sm">В проекте пока нет досок.</p>
        <Button
          isIconOnly
          size="sm"
          variant="primary"
          aria-label="Добавить доску"
          isDisabled={creatingBoard}
          onPress={() => void handleAddBoard()}
        >
          {creatingBoard ? <Spinner size="sm" color="current" /> : <Plus className="size-4" />}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Tabs
        className="min-w-0 flex-1"
        orientation="horizontal"
        selectedKey={currentBoardId != null ? String(currentBoardId) : undefined}
        variant="secondary"
        onSelectionChange={(key) => {
          if (key === null || key === undefined || key === 'add-board') return;
          dispatch(setCurrentBoardId(Number(key)));
        }}
      >
        <Tabs.ListContainer>
          <Tabs.List
            aria-label="Доски проекта"
            className="w-full max-w-full flex-row flex-nowrap gap-8 overflow-x-auto px-2"
          >
            {boards.map((board) => (
              <Tabs.Tab
                key={board.id}
                id={String(board.id)}
                className="group relative inline-flex w-fit min-w-[150px] max-w-[150px] shrink-0 items-center justify-between gap-1 px-2"
              >
                {/* TODO(kanban-tabs): временно отключено перемещение вкладок досок. */}
                {/*
                <BoardMoveButtons
                  canMoveLeft={index > 0}
                  canMoveRight={index < boards.length - 1}
                  onMoveLeft={() => handleMoveBoard(board.id, 'left')}
                  onMoveRight={() => handleMoveBoard(board.id, 'right')}
                />
                */}
                <span className="max-w-[12rem] truncate">{board.title}</span>
                {projectId != null && (
                  <BoardsTabsMenu
                    board={board}
                    projectId={projectId}
                    isBusy={creatingBoard}
                  />
                )}
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
            <Tabs.Tab key="add-board" id="add-board" className="w-fit shrink-0 p-0">
              <Button
                isIconOnly
                size="sm"
                className="ml-3 max-h-[25px] max-w-[25px]"
                variant="primary"
                aria-label="Добавить доску"
                isDisabled={creatingBoard}
                onPointerDown={(event) => event.stopPropagation()}
                onPress={() => void handleAddBoard()}
              >
                {creatingBoard ? (
                  <Spinner size="sm" color="current" />
                ) : (
                  <Plus className="size-4" />
                )}
              </Button>
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
    </div>
  );
}
