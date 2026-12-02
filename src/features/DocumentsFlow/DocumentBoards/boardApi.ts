import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';

export type DocumentBoardSummary = {
  id: number;
  title: string;
  documentId: number | null;
  documentName: string | null;
  documentDirection: 'outgoing' | 'incoming' | null;
  updatedAt: string;
  canManage: boolean;
  author: DocumentBoardUser | null;
};

export type DocumentBoardUser = {
  id: number;
  fullName: string;
};

export type DocumentBoardScene = {
  elements: unknown[];
  files: Record<string, unknown>;
};

export type DocumentBoardDetail = DocumentBoardSummary & {
  scene: DocumentBoardScene;
  participants: DocumentBoardUser[];
  me: DocumentBoardUser;
};

/** Ответ PATCH: название и состав. Сцена в нём не приезжает. */
export type DocumentBoardMeta = Omit<DocumentBoardDetail, 'scene'>;

function authHeaders(json = false): HeadersInit {
  const accessToken = store.getState().auth.accessToken;
  return {
    Authorization: `Bearer ${accessToken ?? ''}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

export async function fetchDocumentBoards(documentId?: number): Promise<DocumentBoardSummary[]> {
  const query = documentId ? new URLSearchParams({ documentId: String(documentId) }) : undefined;
  const data = await apiFetch<{ items: DocumentBoardSummary[] }>(documentsFlowUrl('/boards', query), {
    credentials: 'include',
    headers: authHeaders(),
  });
  return data.items;
}

export async function fetchDocumentBoard(boardId: number): Promise<DocumentBoardDetail> {
  const data = await apiFetch<{ board: DocumentBoardDetail }>(documentsFlowUrl(`/boards/${boardId}`), {
    credentials: 'include',
    headers: authHeaders(),
  });
  return data.board;
}

export async function createDocumentBoard(body: {
  title: string;
  documentId?: number;
  userIds?: number[];
}): Promise<DocumentBoardSummary> {
  const data = await apiFetch<{ board: DocumentBoardSummary }>(documentsFlowUrl('/boards'), {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(body),
  });
  return data.board;
}

export async function updateDocumentBoard(
  boardId: number,
  body: { title?: string; userIds?: number[] },
): Promise<DocumentBoardMeta> {
  const data = await apiFetch<{ board: DocumentBoardMeta }>(documentsFlowUrl(`/boards/${boardId}`), {
    method: 'PATCH',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(body),
  });
  return data.board;
}

export async function revokeDocumentBoardUsers(boardId: number, userIds: number[]): Promise<void> {
  if (userIds.length === 0) return;
  const response = await fetch(`${boardServerUrl()}/boards/${boardId}/revoke`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({ userIds }),
  });
  if (!response.ok) throw new Error('board revoke failed');
}

export async function saveDocumentBoardScene(
  boardId: number,
  scene: DocumentBoardScene,
  opts?: { keepalive?: boolean; quiet?: boolean },
): Promise<void> {
  await apiFetch<void>(documentsFlowUrl(`/boards/${boardId}/scene`), {
    method: 'PUT',
    credentials: 'include',
    keepalive: opts?.keepalive === true,
    headers: authHeaders(true),
    body: JSON.stringify(scene),
    isCustomErrorHandler: opts?.quiet === true || opts?.keepalive === true,
  });
}

/** Применяет новый список участников: сначала сохраняет состав, затем отзывает доступ у исключённых. */
export async function saveDocumentBoardParticipants(
  board: DocumentBoardDetail,
  participants: DocumentBoardUser[],
): Promise<DocumentBoardDetail> {
  const nextIds = new Set(participants.map((user) => user.id));
  const removed = board.participants
    .filter((user) => !nextIds.has(user.id))
    .map((user) => user.id);
  const next = await updateDocumentBoard(board.id, {
    userIds: participants.map((user) => user.id),
  });
  // Доступ уже отозван составом участников; закрываем живую сессию фоном, не задерживая диалог.
  if (removed.length > 0) {
    void revokeDocumentBoardUsers(board.id, removed).catch(() => {
      // Сокет всё равно отвалится по таймауту — UI уже обновлён.
    });
  }
  return { ...board, ...next, scene: board.scene };
}

export async function searchDocumentBoardUsers(query: string): Promise<DocumentBoardUser[]> {
  const params = new URLSearchParams({ query });
  const data = await apiFetch<{ users: DocumentBoardUser[] }>(documentsFlowUrl('/users/search', params), {
    credentials: 'include',
    headers: authHeaders(),
    isCustomErrorHandler: true,
  });
  return data.users;
}

export async function deleteDocumentBoard(boardId: number): Promise<void> {
  await apiFetch<void>(documentsFlowUrl(`/boards/${boardId}`), {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
}

const nginxOrigin = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(/\/+$/, '');

export function boardServerUrl(): string {
  const configured = process.env.NEXT_PUBLIC_EXCALIDRAW_SERVER_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window === 'undefined') return '/excalidraw';
  const onNginx = window.location.origin === new URL(nginxOrigin).origin;
  if (!onNginx && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return `${nginxOrigin}/excalidraw`;
  }
  return `${window.location.origin}/excalidraw`;
}
