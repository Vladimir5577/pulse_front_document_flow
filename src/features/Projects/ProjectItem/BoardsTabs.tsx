'use client';

import { Button, Spinner, Tabs } from '@heroui/react';
import { Plus } from '@gravity-ui/icons';
import { useEffect, useState } from 'react';
import { setCurrentBoardId } from '@/redux/projects/projectsSlice';
import { createProjectBoard } from '@/redux/projects/projectsThunkBoards';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { BoardsTabsMenu } from './BoardsTabsMenu';

function randomBoardTitle(): string {
  return `Доска ${Math.random().toString(36).slice(2, 8)}`;
}

export function BoardsTabs() {
  const dispatch = useAppDispatch();
  const project = useAppSelector((state) => state.projects.view.data);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const [creatingBoard, setCreatingBoard] = useState(false);

  const projectId = project?.id ?? null;
  const boards = project?.boards ?? []; // eslint-disable-line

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
    }finally {
      setCreatingBoard(false);
    }
  };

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
            className="w-full max-w-full flex-row flex-nowrap overflow-x-auto"
          >
            {boards.map((board) => (
              <Tabs.Tab
                key={board.id}
                id={String(board.id)}
                className="inline-flex justify-between w-fit min-w-[150px] max-w-[150px] shrink-0 items-center gap-1 px-2"
              >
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
