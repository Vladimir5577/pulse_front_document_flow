/** Path helpers: первая доска → `/projects/:id`, остальные → `…/board-:id`, задача → `…/task-:id`. */

export function projectBoardPath(
  projectId: number,
  boardId: number,
  firstBoardId?: number | null,
): string {
  if (firstBoardId != null && boardId === firstBoardId) {
    return `/projects/${projectId}`;
  }
  return `/projects/${projectId}/board-${boardId}`;
}

export function projectTaskPath(
  projectId: number,
  boardId: number,
  taskId: number,
  firstBoardId?: number | null,
): string {
  if (firstBoardId != null && boardId === firstBoardId) {
    return `/projects/${projectId}/task-${taskId}`;
  }
  return `/projects/${projectId}/board-${boardId}/task-${taskId}`;
}

export function projectBoardArchivePath(projectId: number, boardId: number): string {
  return `/projects/${projectId}/board-${boardId}/archive`;
}

export function parseBoardKey(segment: string): number | null {
  const match = /^board-(\d+)$/.exec(segment);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export function parseTaskKey(segment: string): number | null {
  const match = /^task-(\d+)$/.exec(segment);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isFinite(id) && id > 0 ? id : null;
}
