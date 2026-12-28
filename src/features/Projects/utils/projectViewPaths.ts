/** Path helpers: доска → `…/board-:id`, задача → `…/board-:id/task-:id` (всегда с board — стабильный permalink). */

export const HISTORY_SEARCH_PARAM = 'history';

export function isHistoryQuery(search: Pick<URLSearchParams, 'get'>): boolean {
  return search.get(HISTORY_SEARCH_PARAM) === 'true';
}

export function withHistoryQuery(path: string, open: boolean): string {
  const qIndex = path.indexOf('?');
  const pathname = qIndex === -1 ? path : path.slice(0, qIndex);
  const params = new URLSearchParams(qIndex === -1 ? '' : path.slice(qIndex + 1));
  if (open) params.set(HISTORY_SEARCH_PARAM, 'true');
  else params.delete(HISTORY_SEARCH_PARAM);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function writeHistoryQuery(open: boolean, path?: string) {
  if (typeof window === 'undefined') return;
  const current = `${window.location.pathname}${window.location.search}`;
  const next = withHistoryQuery(path ?? current, open);
  if (next === current) return;
  window.history.pushState(null, '', next);
}

export function projectBoardPath(projectId: number, boardId: number): string {
  return `/projects/${projectId}/board-${boardId}`;
}

export function projectTaskPath(projectId: number, boardId: number, taskId: number): string {
  return `/projects/${projectId}/board-${boardId}/task-${taskId}`;
}

export function projectBoardArchivePath(projectId: number, boardId: number): string {
  return `/projects/${projectId}/board-${boardId}/archive`;
}

export function projectBoardArchiveTaskPath(
  projectId: number,
  boardId: number,
  taskId: number,
): string {
  return `/projects/${projectId}/board-${boardId}/archive/task-${taskId}`;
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
