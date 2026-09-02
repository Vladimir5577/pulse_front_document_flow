import type { ProjectsListState } from '@/types/features/projectsList';

/** Краткие данные пользователя в ответе проекта. */
export interface ProjectUserRef {
  id: number | null;
  login: string | null;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
}

/** Доска проекта `GET /spa/api/kanban/projects/{id}`. */
export interface ProjectBoard {
  id: number;
  title: string;
  position: number;
  updatedAt: string | null;
  doneColumnId: number | null;
}

export interface BoardCardLabel {
  id: number;
  name: string;
  color: string;
}

export interface BoardCardAssignee {
  id: number;
  name: string;
  avatarUrl: string | null;
}

export interface BoardCard {
  id: number;
  title: string;
  description: string | null;
  position: number;
  priority: string | null;
  dueDate: string | null;
  labels: BoardCardLabel[];
  assignees: BoardCardAssignee[];
  checklistTotal: number;
  checklistDone: number;
  commentsCount: number;
  borderColor: string | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface BoardCardCreatedBy {
  id: number;
  firstname: string | null;
  lastname: string | null;
}

/** Комментарий карточки (`GET /spa/api/kanban/cards/{id}/comments`). */
export interface BoardCardComment {
  id: number;
  body: string;
  authorName: string;
  authorId: number;
  createdAt: string | null;
  updatedAt: string | null;
}

/** Вложение карточки (`GET /spa/api/kanban/cards/{id}` → `attachments`). */
export interface BoardCardAttachment {
  id: number;
  filename: string;
  contentType: string | null;
  sizeBytes: number;
  context: string;
  createdAt: string | null;
  previewUrl: string | null;
  authorId: number | null;
  authorName: string | null;
}

/** Подзадача карточки (`GET /spa/api/kanban/cards/{id}/subtasks`, а также `GET /spa/api/kanban/cards/{id}` → `subtasks`). */
export interface BoardCardSubtask {
  id: number;
  title: string;
  status: 'to_do' | 'done';
  isCompleted: boolean;
  position: number;
  userId: number | null;
  userName: string | null;
}

/** Автор события в ленте активности карточки. */
export interface BoardCardActivityUser {
  id: number;
  name: string;
}

/** Событие истории задачи — `GET /spa/api/kanban/cards/{id}/activities`. */
export interface BoardCardActivity {
  type: string;
  label: string;
  icon: string;
  oldValue: string | null;
  newValue: string | null;
  user: BoardCardActivityUser | null;
  createdAt: string | null;
}

/** Ответ `GET /spa/api/kanban/cards/{id}/activities`. */
export interface BoardCardActivitiesResponse {
  items: BoardCardActivity[];
  hasMore: boolean;
  nextOffset: number;
}

/** Ответ `GET /spa/api/kanban/cards/{id}` (детали задачи для сайдбара). */
export interface BoardCardDetail {
  id: number;
  title: string;
  description: string | null;
  position: number;
  priority: string | null;
  priorityLabel?: string | null;
  priorityColor?: string | null;
  dueDate: string | null;
  labels: BoardCardLabel[];
  assignees: BoardCardAssignee[];
  columnId: number;
  columnTitle: string;
  boardId: number;
  isArchived: boolean;
  completedAt: string | null;
  completedBy: BoardCardCreatedBy | null;
  borderColor: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy?: BoardCardCreatedBy | null;
  comments?: BoardCardComment[];
  attachments?: BoardCardAttachment[];
  subtasks?: BoardCardSubtask[];
}

/**
 * Карточка на доске в `cardsByColumnId`.
 * Колонка = ключ Record; `status` — денормализованный id колонки (строка),
 * обновляется при перемещении (удобно для патчей/realtime).
 */
export interface KanbanItem extends BoardCard {
  /** Идентификатор колонки строкой (id колонки). */
  status: string;
  /**
   * Кэш подзадач для инлайн-редактора на карточке; появляется после
   * `fetchBoardCardSubtasks` (boardCardPatched мержит его в item доски).
   */
  subtasks?: BoardCardSubtask[];
}

/** Колонка доски без вложенных карточек. */
export interface BoardColumn {
  id: number;
  title: string;
  headerColor: string;
  position: number;
}

/** Сырая колонка с вложенными карточками — формат API. */
export interface RawBoardColumn extends BoardColumn {
  cards: BoardCard[];
}

/** Сырой ответ `GET /spa/api/kanban/projects/{id}/boards/{boardId}`. */
export interface RawProjectBoardDetail {
  id: number;
  title: string;
  updatedAt: string | null;
  doneColumnId: number | null;
  columns: RawBoardColumn[];
}

/**
 * Нормализованное состояние доски в Redux.
 * Карточки — по колонкам: ключ = String(columnId).
 */
export interface ProjectBoardDetail {
  id: number;
  title: string;
  updatedAt: string | null;
  doneColumnId: number | null;
  columns: BoardColumn[];
  cardsByColumnId: Record<string, KanbanItem[]>;
  /** Все метки доски. Есть после `GET /cards/{id}/standalone`; с полной доски может не прийти. */
  labels?: BoardCardLabel[];
}

/** Ответ `GET /spa/api/kanban/cards/{id}/standalone`. */
export interface BoardCardStandalone {
  card: BoardCardDetail;
  projectId: number;
  memberRole: string;
  isOwner: boolean;
  isProjectAdmin: boolean;
  doneColumnId: number | null;
  columns: BoardColumn[];
  members: ProjectMember[];
  labels: BoardCardLabel[];
}

/** Участник проекта. */
export interface ProjectMember {
  userId: number | null;
  login: string | null;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
  profession: string | null;
  avatarUrl: string | null;
  role: string | null;
  roleLabel: string | null;
  isOwner: boolean;
}

/** Ответ `POST /spa/api/kanban/projects`. */
export interface CreatedProject {
  id: number;
  name: string;
  description: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  isOwner: boolean;
  isProjectAdmin: boolean;
  entryBoardId: number | null;
}

/** Ответ `PATCH /spa/api/kanban/projects/{id}`. */
export interface UpdatedProject {
  id: number;
  name: string;
  description: string | null;
  updatedAt: string | null;
}

/** Ответ `GET /spa/api/kanban/projects/{id}`. */
export interface ProjectDetail {
  id: number;
  name: string;
  description: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  owner: ProjectUserRef | null;
  isOwner: boolean;
  isProjectAdmin: boolean;
  memberRole: string;
  boards: ProjectBoard[];
  members: ProjectMember[];
}

/** Карточка в списке архива — `GET /spa/api/kanban/projects/{id}/boards/{boardId}/archive`. */
export interface ArchivedBoardCard {
  id: number;
  title: string;
  description: string | null;
  columnTitle: string;
  borderColor: string | null;
  createdAt: string | null;
  archivedAt: string | null;
  archivedBy: BoardCardAssignee | null;
  completedAt: string | null;
  completedBy: BoardCardAssignee | null;
  assignees: BoardCardAssignee[];
}

export interface BoardArchivePagination {
  currentPage: number;
  totalPages: number;
  total: number;
  limit: number;
}

export type BoardArchiveOrderBy =
  | 'title'
  | 'column'
  | 'archived_at'
  | 'created_at'
  | 'completed_at';

export type BoardArchiveOrder = 'ASC' | 'DESC';

export interface BoardArchiveFilters {
  title: string;
  description: string;
  dateFrom: string;
  dateTo: string;
}

export type EditDialogActiveTab = 'comments' | 'description' | 'subtasks' | 'info';

export interface BoardViewFilters {
  onlyMyTasks: boolean;
}

export interface ProjectsState {
  /** Админский справочник `GET /spa/api/kanban/projects`. */
  list: ProjectsListState;
  archiveView: {
    projectId: number | null;
    boardId: number | null;
    cards: ArchivedBoardCard[];
    pagination: BoardArchivePagination | null;
    archivedCount: number;
    filters: BoardArchiveFilters;
    orderBy: BoardArchiveOrderBy;
    order: BoardArchiveOrder;
    page: number;
    loading: boolean;
    error: string | null;
  };
  view: {
    data: ProjectDetail | null;
    loading: boolean;
    error: string | null;
    /** Выбранная (текущая) доска в проекте. */
    currentBoardId: number | null;
  };
  boardView: {
    data: ProjectBoardDetail | null;
    loading: boolean;
    error: string | null;
    filters: BoardViewFilters;
    /** Инлайн-редактор подзадач на карточке доски (`CardSubtasks`). */
    openSubtasksCardId: number | null;
    /** Спиннер на кнопке меню карточки во время async-операций из `KanbanCardMenu`. */
    pendingTaskMenuId: number | null;
  };
  /** Детали открытой карточки (сайдбар задачи), `GET /spa/api/kanban/cards/{id}`. */
  cardView: {
    cardId: number | null;
    data: BoardCardDetail | null;
    loading: boolean;
    error: string | null;
    /** Ленивая лента активности — `GET /spa/api/kanban/cards/{id}/activities`. */
    activities: {
      items: BoardCardActivity[];
      loading: boolean;
      loadingMore: boolean;
      error: string | null;
      hasMore: boolean;
      nextOffset: number;
      loaded: boolean;
    };
  };
  rightsDeniedModalOpen: boolean;
  editDialogActiveTab: EditDialogActiveTab;
}
