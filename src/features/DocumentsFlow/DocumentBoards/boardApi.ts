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
): Promise<DocumentBoardDetail> {
  const data = await apiFetch<{ board: DocumentBoardDetail }>(documentsFlowUrl(`/boards/${boardId}`), {
    method: 'PATCH',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(body),
  });
  return data.board;
}

export async function saveDocumentBoardScene(
  boardId: number,
  scene: DocumentBoardScene,
): Promise<void> {
  await apiFetch<void>(documentsFlowUrl(`/boards/${boardId}/scene`), {
    method: 'PUT',
    credentials: 'include',
    headers: authHeaders(true),
    body: JSON.stringify(scene),
  });
}

export async function deleteDocumentBoard(boardId: number): Promise<void> {
  await apiFetch<void>(documentsFlowUrl(`/boards/${boardId}`), {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
}

export function boardRelayUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BOARD_RELAY_URL?.trim();
  if (configured) return configured;
  // Локальный next не проксирует сокет: релей слушает :3010.
  // На чужом хосте сокет идёт через nginx того же origin (/board-relay).
  if (typeof window === 'undefined' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'ws://localhost:3010';
  }
  const ws = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${ws}//${window.location.host}/board-relay`;
}
