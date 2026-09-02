import type { BoardCardLabel, BoardColumn, ProjectMember } from '@/types/features/projects';

/** Контекст панели задачи вне доски (`GET /spa/api/kanban/cards/{id}/standalone`). */
export interface TasksState {
  projectId: number | null;
  memberRole: string | null;
  members: ProjectMember[];
  columns: BoardColumn[];
  labels: BoardCardLabel[];
  doneColumnId: number | null;
}
