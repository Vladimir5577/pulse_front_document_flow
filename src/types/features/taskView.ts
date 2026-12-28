import type {
  BoardCardDetail,
  BoardCardLabel,
  BoardColumn,
  KanbanItem,
  ProjectHistoryItem,
  ProjectMember,
} from '@/types/features/projects';

/** Участник в модалке «кто просмотрел». */
export interface CommentReaderUser {
  id: number;
  login: string | null;
  lastname: string | null;
  firstname: string | null;
  patronymic?: string | null;
  avatarName?: string | null;
  avatarUrl?: string | null;
}

export interface CommentReader {
  user: CommentReaderUser | null;
  readAt: string;
  readBeforeEdit: boolean;
}

/** `GET /spa/api/kanban/cards/{cardId}/comments/{commentId}/readers`. */
export type CommentReadersResponse = CommentReader[];

export type TaskViewCardPatch = { id: number } & Partial<BoardCardDetail> & Partial<KanbanItem>;

export type TaskViewActiveTab = 'comments' | 'description' | 'subtasks' | 'time' | 'info';

/** Контекст панели: с доски прокидываем сами, иначе из `GET .../standalone`. */
export interface OpenTaskContext {
  projectId: number;
  boardId?: number;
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
  commentReaders: {
    commentId: number | null;
    items: CommentReader[];
    loading: boolean;
    error: string | null;
  };
}
