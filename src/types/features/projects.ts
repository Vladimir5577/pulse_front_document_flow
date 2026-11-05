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
  /** NULL — активна. Время — когда доску убрали из вкладок. */
  archivedAt: string | null;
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
  estimateMinutes?: number | null;
  loggedMinutes?: number;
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
  /** Файлы комментария, до 8. */
  attachments: BoardCardAttachment[];
}

/**
 * Вложение карточки (`attachments`, таблица `kanban_attachment`) или комментария
 * (`comments[].attachments`, таблица `kanban_card_comment_attachment`). Это разные
 * таблицы со своими id и путями API: у файла комментария задан `commentId`.
 */
export interface BoardCardAttachment {
  id: number;
  filename: string;
  contentType: string | null;
  sizeBytes: number;
  /** Только у файла комментария. */
  commentId?: number;
  createdAt: string | null;
  previewUrl: string | null;
  /** Только у файла карточки: у файла комментария автор — автор комментария. */
  authorId?: number | null;
  authorName?: string | null;
}

/** Ребёнок карточки (`GET /spa/api/kanban/cards/{id}` → `children[]`). */
export interface BoardCardChild {
  id: number;
  title: string;
  position: number;
  completedAt: string | null;
  assigneeIds?: number[];
}

/** Подзадача в UI чеклиста — маппится из `children[]` на границе fetch. */
export interface BoardCardSubtask {
  id: number;
  title: string;
  status: 'to_do' | 'done';
  isCompleted: boolean;
  position: number;
  userId: number | null;
  userName: string | null;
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
  estimateMinutes?: number | null;
  loggedMinutes?: number;
  comments?: BoardCardComment[];
  attachments?: BoardCardAttachment[];
  /** Докуда текущий пользователь дочитал. `0` — карточку ещё не открывали. */
  lastReadCommentId?: number;
  parentId?: number | null;
  children?: BoardCardChild[];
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

export interface BoardViewFilters {
  onlyMyTasks: boolean;
}

/** Автор записи истории проекта — `GET /spa/api/kanban/projects/{id}/history`. */
export interface ProjectHistoryUser {
  id: number;
  name: string;
}

/** Запись истории жестов проекта. Фраза — с фронта по `action`. */
export interface ProjectHistoryItem {
  id: number;
  action: string;
  entityTitle: string;
  entityLink: string;
  before?: string;
  after?: string;
  isChild?: boolean;
  createdAt: string;
  user: ProjectHistoryUser | null;
  entityId?: number;
}

/** Ответ `GET /spa/api/kanban/projects/{id}/history`. */
export interface ProjectHistoryListResponse {
  items: ProjectHistoryItem[];
  hasMore: boolean;
  nextCursor: number;
}

/** Ответ `POST /spa/api/kanban/projects/{id}/undo`. */
export interface ProjectHistoryUndoResponse {
  action: string;
  entityTitle: string;
  isChild?: boolean;
}
