'use client';

import { useSortable } from '@dnd-kit/react/sortable';
import { Tabs } from '@heroui/react';
import type { Ref } from 'react';
import { DYN_TAB } from './DynamicTabs/dynamicTabGeometry';
import { BoardMoveButtons } from './BoardMoveButtons';
import { BoardsTabsMenu } from './BoardsTabsMenu';
import { isActionAllowed } from '@/features/Projects/utils/rightsUtils';
import { cn } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { ProjectBoard } from '@/types/features/projects';

export interface BoardsTabsTabProps {
  board: ProjectBoard;
  index: number;
  boardsCount: number;
  projectId: number;
  isBusy: boolean;
  isSelected: boolean;
  onReorderToIndex: (boardId: number, newIndex: number) => void;
}

interface BoardsTabsTabViewProps extends BoardsTabsTabProps {
  tabRef?: Ref<HTMLDivElement>;
  isDragging?: boolean;
  canDrag?: boolean;
}

/** Вкладка лежит поверх «блоба», который рисует её фон. */
const DYN_TAB_BASE = 'dyn-tabs:z-[1]';

/* Активная вкладка лежит на блобе цвета холста, а темы красят выбранную вкладку
   под тёмный тулбар (--snow): поверх белого блоба это белым по белому —
   проявлялось при наведении мыши и при открытом меню вкладки. Тематические
   правила стоят с !important и специфичностью до (0,7,1) за счёт :hover и
   :has(), так что спорить специфичностью — гонка. Важные утилиты лежат в слое
   utilities и выигрывают у важных объявлений вне слоёв при любом селекторе.
   Тень-«пилюлю» гасим, но кольцо фокуса — это тоже box-shadow: клавиатурный
   фокус на активной вкладке обязан остаться видимым. */
const DYN_TAB_SELECTED =
  'dyn-tabs:bg-transparent! dyn-tabs:text-[var(--dyn-tabs-surface-fg)]! dyn-tabs:not-focus-visible:shadow-none!';

/* Кнопки внутри вкладки темы красят по собственным селекторам, до них не
   доходит ни унаследованный цвет, ни токен со вкладки — поэтому цвет и токены
   передаются им классом напрямую. Дотягиваться селектором вида
   [&_.boards-tabs-menu__btn] нельзя: Tailwind превращает `_` в пробел, и BEM-имя
   с двойным подчёркиванием разъезжается в два селектора. */
const DYN_TAB_SELECTED_BTN =
  'dyn-tabs:text-[var(--dyn-tabs-surface-fg)]! dyn-tabs:[--button-fg:var(--dyn-tabs-surface-fg)]! dyn-tabs:[--board-move-btn-text:var(--dyn-tabs-surface-fg)]! dyn-tabs:[--board-move-btn-text-hover:var(--dyn-tabs-surface-fg)]!';

function BoardsTabsTabView({
  board,
  index,
  boardsCount,
  projectId,
  isBusy,
  isSelected,
  onReorderToIndex,
  tabRef,
  isDragging = false,
  canDrag = false,
}: BoardsTabsTabViewProps) {
  return (
    <Tabs.Tab
      ref={tabRef}
      id={String(board.id)}
      className={cn(
        'group relative inline-flex w-fit min-w-[150px] max-w-[150px] shrink-0 items-center justify-between gap-1 overflow-visible px-2 hover:!opacity-100',
        DYN_TAB_BASE,
        isSelected && DYN_TAB_SELECTED,
        canDrag && 'touch-none active:cursor-grabbing',
        isDragging && 'opacity-50',
      )}
    >
      <BoardMoveButtons
        canMoveLeft={index > 0}
        canMoveRight={index < boardsCount - 1}
        onMoveLeft={() => onReorderToIndex(board.id, index - 1)}
        onMoveRight={() => onReorderToIndex(board.id, index + 1)}
        isActiveBoard={isSelected}
        btnClassName={isSelected ? DYN_TAB_SELECTED_BTN : undefined}
      />
      <div
        title={board.title?.length > 14 ? board.title : ''}
        className="min-w-0 truncate flex-1 cursor-pointer">
        {board.title}
      </div>
      <BoardsTabsMenu
        board={board}
        projectId={projectId}
        isBusy={isBusy}
        isSelected={isSelected}
        btnClassName={isSelected ? DYN_TAB_SELECTED_BTN : undefined}
      />
      {/* Фон активной вкладки рисует блоб — штатное подчёркивание не нужно. */}
      <Tabs.Indicator className="dyn-tabs:hidden!" />
    </Tabs.Tab>
  );
}

/** Вкладка без dnd-kit — для мобайла. */
export function BoardsTabsTab(props: BoardsTabsTabProps) {
  return <BoardsTabsTabView {...props} />;
}

/** Вкладка с drag-and-drop — для десктопа. */
export function BoardsTabsSortableTab(props: BoardsTabsTabProps) {
  const { board, index } = props;
  const memberRole = useAppSelector((state) => state.projects.view.data?.memberRole);
  const canReorder = isActionAllowed('board_edit', memberRole);

  const { ref, isDragging } = useSortable({
    id: board.id,
    index,
    type: 'board',
    accept: 'board',
    group: 'project-boards',
    // Соседние вкладки разъезжаются той же кривой и за то же время, что и
    // перетекание формы: перестановка должна читаться одним движением, а не
    // мгновенным перескоком под плавно едущей формой.
    transition: { duration: DYN_TAB.DURATION_MS, easing: DYN_TAB.EASING },
  });

  return (
    <BoardsTabsTabView
      {...props}
      tabRef={ref}
      isDragging={isDragging}
      canDrag={canReorder}
    />
  );
}
