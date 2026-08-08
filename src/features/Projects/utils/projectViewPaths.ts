/** Path helpers: доска → `…/board-:id`, задача → `…/board-:id/task-:id` (всегда с board — стабильный permalink). */

export function projectBoardPath(projectId: number, boardId: number): string {
  return `/projects/${projectId}/board-${boardId}`;
}

export function projectTaskPath(projectId: number, boardId: number, taskId: number): string {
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
