import type { BoardColumn, KanbanItem } from '@/types/features/projects';
import type { RootState } from '../../store';

const EMPTY_BOARD_COLUMNS: BoardColumn[] = [];
const EMPTY_BOARD_ITEMS: KanbanItem[] = [];

export const selectBoardColumns = (state: RootState) =>
  state.projects.boardView.data?.columns ?? EMPTY_BOARD_COLUMNS;

export const selectBoardItems = (state: RootState) =>
  state.projects.boardView.data?.items ?? EMPTY_BOARD_ITEMS;
