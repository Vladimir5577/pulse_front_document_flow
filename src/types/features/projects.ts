/** Краткие данные пользователя в ответе проекта. */
export interface ProjectUserRef {
  id: number | null;
  login: string | null;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
}

/** Доска проекта `GET /spa/api/projects/{id}`. */
export interface ProjectBoard {
  id: number;
  title: string;
  updatedAt: string | null;
}

export interface BoardCardLabel {
  id: number;
  name: string;
  color: string;
}

export interface BoardCardAssignee {
  id: number;
  name: string;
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
  updatedAt: string | null;
}

export interface BoardColumn {
  id: number;
  title: string;
  headerColor: string;
  position: number;
  cards: BoardCard[];
}

/** Ответ `GET /spa/api/projects/{id}/boards/{boardId}`. */
export interface ProjectBoardDetail {
  id: number;
  title: string;
  updatedAt: string | null;
  columns: BoardColumn[];
}

/** Участник проекта. */
export interface ProjectMember {
  userId: number | null;
  login: string | null;
  lastname: string | null;
  firstname: string | null;
  patronymic: string | null;
  profession: string | null;
  role: string | null;
  roleLabel: string | null;
  isOwner: boolean;
}

/** Ответ `POST /spa/api/projects`. */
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

/** Ответ `GET /spa/api/projects/{id}`. */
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

export interface ProjectsState {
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
  };
}
