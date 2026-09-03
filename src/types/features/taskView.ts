import type {
  BoardCardActivity,
  BoardCardDetail,
  BoardCardLabel,
  BoardColumn,
  KanbanItem,
  ProjectMember,
} from '@/types/features/projects';

export type TaskViewCardPatch = { id: number } & Partial<BoardCardDetail> & Partial<KanbanItem>;

export type TaskViewActiveTab = 'comments' | 'description' | 'subtasks' | 'info';

/** Контекст панели (`GET /spa/api/kanban/cards/{id}/standalone`). */
export interface TaskViewContextState {
  projectId: number | null;
  memberRole: string | null;
  members: ProjectMember[];
  columns: BoardColumn[];
  labels: BoardCardLabel[];
  doneColumnId: number | null;
}

export interface TaskViewCardState {
  cardId: number | null;
  data: BoardCardDetail | null;
  loading: boolean;
  error: string | null;
  activities: {
    items: BoardCardActivity[];
    loading: boolean;
    loadingMore: boolean;
    error: string | null;
    hasMore: boolean;
    nextOffset: number;
    loaded: boolean;
  };
}

export interface TaskViewState {
  card: TaskViewCardState;
  context: TaskViewContextState;
  activeTab: TaskViewActiveTab;
  rightsDeniedModalOpen: boolean;
}
