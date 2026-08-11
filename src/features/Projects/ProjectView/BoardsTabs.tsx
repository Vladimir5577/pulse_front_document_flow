'use client';

import { DragDropProvider, type DragEndEvent } from '@dnd-kit/react';
import type { BeforeDragStartEvent } from '@dnd-kit/abstract';
import { Feedback } from '@dnd-kit/dom';
import { isSortable } from '@dnd-kit/react/sortable';
import { Button, Tabs } from '@heroui/react';
import { useIsMobile } from '@heroui/use-is-mobile';
import { Plus } from '@gravity-ui/icons';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { projectBoardsReplaced, setCurrentBoardId } from '@/redux/projects/slices';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { patchProjectBoardPosition } from '@/redux/projects/thunks/boards';
import { ButtonAddBoard } from '../components/ButtonAddBoard';
import { CreateBoardDialog } from '../modals/CreateBoardDialog';
import { BoardTabsScrollShadow } from './BoardTabsScrollShadow';
import { BoardsTabsSortableTab, BoardsTabsTab } from './BoardsTabsSortableTab';
import { TabShapeBlob } from './DynamicTabs/TabShapeBlob';
import { DYN_TAB } from './DynamicTabs/dynamicTabGeometry';
import { useDynamicTabShape } from './DynamicTabs/useDynamicTabShape';
import { KanbanCommand } from './Kanban/KanbanCommand';
import { cn } from '@/lib/utils';
import { isActionAllowed, showRightsDeniedModal } from '@/features/Projects/utils/rightsUtils';
import { projectBoardPath } from '@/features/Projects/utils/projectViewPaths';
import { commitBoardReorder, sortBoards } from '../utils/boardReorder';

/** Inline-кнопка «Добавить доску». */
const ADD_BOARD_BTN_WIDTH = 24;
/** gap-2 между flex-детьми тулбара. */
const TOOLBAR_GAP = 8;

export function BoardsTabs() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const isMobile = useIsMobile();
  const project = useAppSelector((state) => state.projects.view.data);
  const currentBoardId = useAppSelector((state) => state.projects.view.currentBoardId);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  /** Помещаются ли вкладки + кнопка — тогда «+» сразу за последней вкладкой. */
  const [tabsFit, setTabsFit] = useState(true);

  const toolbarRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLElement | null>(null);

  const projectId = project?.id ?? null;
  const boards = useMemo(
    () => sortBoards(project?.boards ?? []),
    [project?.boards],
  );

  // Холст рендерит родитель (ProjectView) — берём его из DOM, чтобы не поднимать ref.
  // useLayoutEffect и объявление ДО useDynamicTabShape: ref должен быть заполнен
  // к моменту layout-эффекта хука.
  useLayoutEffect(() => {
    canvasRef.current = document.querySelector<HTMLElement>('[data-dyn-canvas]');
    return () => {
      canvasRef.current = null;
    };
  }, [projectId]);

  const selectedBoardId =
    currentBoardId != null && boards.some((board) => board.id === currentBoardId)
      ? currentBoardId
      : boards[0]?.id ?? null;

  const boardsOrderKey = boards.map((b) => b.id).join(',');

  const { startDragFollow, endDragFollow } = useDynamicTabShape(
    { stripRef, scrollerRef, canvasRef },
    '[role="tab"][data-selected="true"]',
    `${selectedBoardId}|${boardsOrderKey}|${tabsFit ? 1 : 0}|${isMobile ? 1 : 0}`,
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

  // Порог: ширина тулбара минус кнопка «Поиск» — не зависит от позиции «+».
  useLayoutEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;

    const check = () => {
      const tabsList = toolbar.querySelector<HTMLElement>('[data-slot="tabs-list"]');
      const searchBtn = toolbar.querySelector<HTMLElement>('#tour-kanban-search');
      if (!tabsList || !searchBtn) return;

      const available = toolbar.clientWidth - searchBtn.offsetWidth - TOOLBAR_GAP;
      const fits = tabsList.offsetWidth + ADD_BOARD_BTN_WIDTH <= available + 1;
      setTabsFit((prev) => (prev === fits ? prev : fits));
    };

    check();
    const ro = new ResizeObserver(check);
    ro.observe(toolbar);
    const tabsList = toolbar.querySelector<HTMLElement>('[data-slot="tabs-list"]');
    const searchBtn = toolbar.querySelector<HTMLElement>('#tour-kanban-search');
    if (tabsList) ro.observe(tabsList);
    if (searchBtn) ro.observe(searchBtn);

    return () => ro.disconnect();
  }, [boards.length]);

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

      dispatch(projectBoardsReplaced(result.boards));
      void dispatch(patchProjectBoardPosition(projectId, boardId, result.newPosition));
    },
    [boards, dispatch, projectId],
  );

  const handleBeforeDragStart = useCallback(
    (event: BeforeDragStartEvent) => {
      if (!canReorderBoards) {
        event.preventDefault();
        return;
      }
      // Пока вкладку тащат, форма активной вкладки должна ехать вместе с ней.
      startDragFollow();
    },
    [canReorderBoards, startDragFollow],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      endDragFollow();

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
    [endDragFollow, reorderBoardToIndex],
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

  const tabListProps = {
    'aria-label': 'Доски проекта',
    className:
      'w-max flex-row flex-nowrap gap-8 rounded-none !overflow-x-visible !overflow-y-visible !bg-transparent !p-0 dyn-tabs:border-b-0!',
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

  return (
    // Тулбар несёт «хром» — полосу за вкладками. Ниже кромки холста хром нужен
    // ровно там, где холст скруглил верхние углы: под вырезом должен
    // просвечивать хром, а не страница. Полоса свешивается вниз на радиус угла
    // (pb), а отрицательный margin возвращает холст на прежнее место — стык
    // вкладки с холстом обязан остаться нулевым.
    // `!` не косметика: темы красят и раскладывают этот же тулбар своими
    // правилами (glass — padding 6px и margin-top -8px) вне слоёв, а важные
    // объявления в слое utilities выигрывают у важных вне слоёв при любом
    // селекторе — специфичностью тут спорить бесполезно.
    <div
      className={cn(
        'projects-board-toolbar px-2 md:pl-4 md:pr-6',
        'dyn-tabs:bg-[var(--dyn-chrome-bg)]! dyn-tabs:backdrop-filter-none!',
        // border-t/-b, а не border-y: последний компилируется в логические
        // border-block-*, а тема задаёт физические границы сверху и снизу.
        'dyn-tabs:mt-0! dyn-tabs:rounded-none! dyn-tabs:border-t-0! dyn-tabs:border-b-0!',
        'dyn-tabs:pb-[var(--dyn-canvas-radius)]! dyn-tabs:-mb-[var(--dyn-canvas-radius)]!',
      )}
    >
      <div ref={toolbarRef} className="flex shrink-0 items-center gap-2 rounded-xl">
        <Tabs
          id="tour-kanban-boards"
          className="min-w-0 flex-1"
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
          <Tabs.ListContainer className="min-w-0">
            <BoardTabsScrollShadow contentKey={boards.length} scrollElRef={scrollerRef}>
              <div
                ref={stripRef}
                data-dyn-strip
                className="group/dyn-strip relative flex w-max min-w-full items-stretch"
              >
                <TabShapeBlob />
                {isMobile ? (
                  tabsList
                ) : (
                  <DragDropProvider
                    plugins={(defaults) =>
                      defaults.map((plugin) =>
                        plugin === Feedback
                          ? Feedback.configure({
                            // Доводка вкладки до места после отпускания — тем же
                            // движением, что и перетекание формы. Прежние 30мс
                            // читались как мгновенный перескок.
                            dropAnimation: {
                              duration: DYN_TAB.DURATION_MS,
                              easing: DYN_TAB.EASING,
                            },
                            keyboardTransition: {
                              duration: DYN_TAB.DURATION_MS,
                              easing: DYN_TAB.EASING,
                            },
                          })
                          : plugin,
                      )
                    }
                    onDragEnd={handleDragEnd}
                    onBeforeDragStart={handleBeforeDragStart}
                  >
                    {tabsList}
                  </DragDropProvider>
                )}
                {tabsFit && (
                  <div className="flex shrink-0 items-center justify-center">
                    <ButtonAddBoard className="ml-2" onPress={openCreateModal} />
                  </div>
                )}
              </div>
            </BoardTabsScrollShadow>
          </Tabs.ListContainer>
        </Tabs>
        {!tabsFit && (
          <ButtonAddBoard
            className="ml-3 size-[32px] min-h-[32px] min-w-[32px]"
            onPress={openCreateModal}
          />
        )}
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
