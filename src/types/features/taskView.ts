import type {
  BoardCardDetail,
  BoardCardLabel,
  BoardColumn,
  KanbanItem,
  ProjectHistoryItem,
  ProjectMember,
} from '@/types/features/projects';

export type TaskViewCardPatch = { id: number } & Partial<BoardCardDetail> & Partial<KanbanItem>;

export type TaskViewActiveTab = 'comments' | 'description' | 'subtasks' | 'info';

/** Контекст панели: с доски прокидываем сами, иначе из `GET .../standalone`. */
export interface OpenTaskContext {
  projectId: number;
  memberRole: string;
  members: ProjectMember[];
  columns: BoardColumn[];
  labels?: BoardCardLabel[];
  doneColumnId: number | null;
}

/** Контекст панели (`GET /spa/api/kanban/cards/{id}/standalone` или с доски). */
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
  activeTab: TaskViewActiveTab;
  activities: {
    items: ProjectHistoryItem[];
    loading: boolean;
    loadingMore: boolean;
    error: string | null;
    hasMore: boolean;
    nextCursor: number;
    loaded: boolean;
  };
}
