'use client';

import { DragDropProvider, PointerSensor, type DragEndEvent } from '@dnd-kit/react';
import type { BeforeDragStartEvent } from '@dnd-kit/abstract';
import { RestrictToHorizontalAxis } from '@dnd-kit/abstract/modifiers';
import { Feedback, PointerActivationConstraints } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Button, Tabs } from '@heroui/react';
import { useIsMobile } from '@/hooks/useIsMobile';
import { Plus } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { type WheelEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { projectBoardsReplaced, setCurrentBoardId } from '@/redux/projects/slices';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { patchProjectBoardPosition } from '@/redux/projects/thunks/boards';
import { ButtonAddBoard } from '../components/ButtonAddBoard';
import { CreateBoardDialog } from '../modals/CreateBoardDialog';
import { BoardsTabsSortableTab, BoardsTabsTab } from './BoardsTabsSortableTab';
import { KanbanCommand } from './Kanban/KanbanCommand';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { commitBoardReorder, sortBoards } from '../utils/boardReorder';

/** Вертикальное колесо → горизонтальная лента табов (скроллер HeroUI). */
function handleTabsWheel(event: WheelEvent<HTMLDivElement>) {
  if (event.deltaY === 0) return;

  const scroller = event.currentTarget.querySelector<HTMLElement>(
    ':scope > .tabs__list-container__scroller',
  );
  if (!scroller) return;

  const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
  const canScroll =
    maxScrollLeft > 0 &&
    ((event.deltaY > 0 && scroller.scrollLeft < maxScrollLeft) ||
      (event.deltaY < 0 && scroller.scrollLeft > 0));
  if (!canScroll) return;

  event.preventDefault();
  scroller.scrollBy({ left: event.deltaY, behavior: 'auto' });
}

export function BoardsTabs() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMobile = useIsMobile();
  const project = useAppSelector((state) => state.projects.view.data);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  /** Номер последнего reorder: поздний отказ раннего drag не откатывает более новый. */
  const reorderSeqRef = useRef(0);

  const projectId = project?.id ?? null;
  const projectIdRef = useRef(projectId);
  useEffect(() => {
    projectIdRef.current = projectId;
  }, [projectId]);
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
  const canReorderBoards = isActionAllowed('board_edit', project?.memberRole);

  const openCreateModal = () => {
    if (projectId == null) return;
    if (!canAddBoard) {
      showRightsDeniedModal(true);
      return;
    }
    setIsCreateModalOpen(true);
  };

  const reorderBoardToIndex = useCallback(
    (boardId: number, newIndex: number) => {
      if (projectId == null) return;

      const result = commitBoardReorder(boards, boardId, newIndex);
      if (!result) return;

      // Откат на исходные position при сбое (FE-18): иначе следующее удачное
      // перетаскивание считало позицию от «отравленной» и сохраняло не тот
      // порядок. Тост уже показал apiFetch.
      const previousBoards = boards;
      const seq = reorderSeqRef.current + 1;
      reorderSeqRef.current = seq;
      dispatch(projectBoardsReplaced(result.boards));
      void dispatch(patchProjectBoardPosition(projectId, boardId, result.newPosition)).catch(() => {
        // Пользователь мог уйти в другой проект или сделать новый drag: чужие
        // доски и более свежий порядок откатом не трогаем.
        if (projectIdRef.current !== projectId || reorderSeqRef.current !== seq) return;
        dispatch(projectBoardsReplaced(previousBoards));
      });
    },
    [boards, dispatch, projectId],
  );

  const handleBeforeDragStart = useCallback(
    (event: BeforeDragStartEvent) => {
      if (!canReorderBoards) {
        event.preventDefault();
      }
    },
    [canReorderBoards],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (event.canceled) {
        return;
      }

      const { source } = event.operation;
      if (!source || !isSortable(source)) {
        return;
      }

      const boardId = Number(source.id);
      const newIndex = source.index;
      const oldIndex = source.initialIndex;

      if (Number.isNaN(boardId) || newIndex === oldIndex) {
        return;
      }

      reorderBoardToIndex(boardId, newIndex);
    },
    [reorderBoardToIndex],
  );

  if (projectId == null) {
    return null;
  }

  if (boards.length === 0) {
    return (
      <>
        <div className="flex flex-col items-start gap-3 px-2 md:px-6">
          <p className="text-sm mt-6">В проекте пока нет досок.</p>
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

  const tabListProps = {
    'aria-label': 'Доски проекта',
    className:
      'w-max !min-w-0 flex-row flex-nowrap gap-8 overflow-hidden rounded-none !bg-transparent !px-0 py-[3px]',
  } as const;

  const tabsList = (
    <Tabs.List {...tabListProps}>
      {boards.map((board, index) => {
        const tabProps = {
          board,
          index,
          boardsCount: boards.length,
          projectId,
          isBusy: isCreateModalOpen,
          isSelected: board.id === selectedBoardId,
          onReorderToIndex: reorderBoardToIndex,
        };

        return isMobile ? (
          <BoardsTabsTab key={board.id} {...tabProps} />
        ) : (
          <BoardsTabsSortableTab key={board.id} {...tabProps} />
        );
      })}
    </Tabs.List>
  );

  const tabsListContainer = (
    <Tabs.ListContainer className="min-w-0 overflow-y-hidden" onWheel={handleTabsWheel}>
      {tabsList}
    </Tabs.ListContainer>
  );

  return (
    <div className="projects-board-toolbar px-2 md:px-6">
      <div className="flex shrink-0 items-center gap-2 rounded-xl">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Tabs
            id="tour-kanban-boards"
            className="min-w-0 w-max max-w-[calc(100%-2.5rem)]"
            orientation="horizontal"
            selectedKey={String(selectedBoardId)}
            variant="secondary"
            onSelectionChange={(key) => {
              if (key === null || key === undefined || key === 'add-board') return;
              const boardId = Number(key);
              if (projectId == null) return;
              dispatch(setCurrentBoardId(boardId));
              router.push(projectBoardPath(projectId, boardId), { scroll: false });
            }}
          >
            {isMobile ? (
              tabsListContainer
            ) : (
              <DragDropProvider
                plugins={(defaults) =>
                  defaults.map((plugin) =>
                    plugin === Feedback
                      ? Feedback.configure({
                        dropAnimation: { duration: 30 },
                        keyboardTransition: { duration: 30 },
                      })
                      : plugin,
                  )
                }
                sensors={(defaults) =>
                  defaults.map((sensor) =>
                    sensor === PointerSensor
                      ? PointerSensor.configure({
                        activationConstraints: [
                          new PointerActivationConstraints.Distance({ value: 0 }),
                        ],
                      }) : sensor,
                  )
                }
                modifiers={[RestrictToHorizontalAxis]}
                onDragEnd={handleDragEnd}
                onBeforeDragStart={handleBeforeDragStart}
              >
                {tabsListContainer}
              </DragDropProvider>
            )}
          </Tabs>
          <ButtonAddBoard
            className="size-[32px] min-h-[32px] min-w-[32px] shrink-0"
            onPress={openCreateModal}
          />
        </div>
        <KanbanCommand />
      </div>
      <CreateBoardDialog
        projectId={projectId}
        isOpen={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
      />
    </div>
  );
}
