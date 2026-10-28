'use client';

import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';

import '@excalidraw/excalidraw/index.css';

import {
  boardRelayUrl,
  fetchDocumentBoard,
  saveDocumentBoardScene,
  updateDocumentBoard,
  type DocumentBoardDetail,
  type DocumentBoardUser,
} from './boardApi';
import {
  pendingElements,
  pendingFiles,
  rememberAppliedScene,
  rememberElementVersions,
  rememberFileSizes,
} from './boardSync';

type ExcalidrawModule = typeof import('@excalidraw/excalidraw');

type SceneElement = { id: string; version: number };

type BoardApi = {
  getSceneElementsIncludingDeleted: () => readonly SceneElement[];
  getAppState: () => object;
  getFiles: () => Record<string, { dataURL?: string }>;
  updateScene: (scene: object) => void;
  addFiles: (files: object[]) => void;
};

const COLLAB_COLORS = ['#846358', '#1e88e5', '#43a047', '#e53935', '#8e24aa', '#fb8c00', '#00897b', '#6d4c41'];
const FLUSH_MS = 50;

function colorFor(userId: number) {
  const hex = COLLAB_COLORS[Math.abs(userId) % COLLAB_COLORS.length];
  return { background: hex, stroke: hex };
}

function asFiles(files: unknown): Record<string, { dataURL?: string }> {
  if (!files || typeof files !== 'object' || Array.isArray(files)) return {};
  return files as Record<string, { dataURL?: string }>;
}

function filesSignature(files: Record<string, { dataURL?: string }>): string {
  const keys = Object.keys(files).sort();
  let size = 0;
  for (const key of keys) size += files[key]?.dataURL?.length ?? 0;
  return `${keys.join(',')}:${size}`;
}

export function DocumentBoardEditor({ boardId }: { boardId: number }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [board, setBoard] = useState<DocumentBoardDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [mod, setMod] = useState<ExcalidrawModule | null>(null);
  const [title, setTitle] = useState('');
  const [participants, setParticipants] = useState<DocumentBoardUser[]>([]);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<DocumentBoardUser[]>([]);
  const [live, setLive] = useState(false);

  const apiRef = useRef<BoardApi | null>(null);
  const modRef = useRef<ExcalidrawModule | null>(null);
  const applyingRef = useRef(false);
  const lastVersionRef = useRef(0);
  const lastFilesRef = useRef('');
  const wsRef = useRef<WebSocket | null>(null);
  const soloTimerRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const lastFlushAtRef = useRef(0);
  const sentVersionsRef = useRef(new Map<string, number>());
  const sentFileSizesRef = useRef(new Map<string, number>());
  const pointerAtRef = useRef(0);
  const closedRef = useRef(false);
  const deniedRef = useRef(false);
  const collabRef = useRef(new Map<string, object>());
  const boardRef = useRef<DocumentBoardDetail | null>(null);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  useEffect(() => {
    closedRef.current = false;
    let cancelled = false;
    void fetchDocumentBoard(boardId)
      .then((next) => {
        if (cancelled) return;
        setBoard(next);
        setTitle(next.title);
        setParticipants(next.participants);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    void import('@excalidraw/excalidraw').then((loaded) => {
      if (!cancelled) {
        modRef.current = loaded;
        setMod(loaded);
      }
    });
    return () => {
      cancelled = true;
      closedRef.current = true;
      wsRef.current?.close();
      if (soloTimerRef.current !== null) window.clearTimeout(soloTimerRef.current);
      if (flushTimerRef.current !== null) window.clearTimeout(flushTimerRef.current);
    };
  }, [boardId]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setFound([]);
      return;
    }
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ query: text });
      void apiFetch<{ users: DocumentBoardUser[] }>(documentsFlowUrl('/users/search', params), {
        credentials: 'include',
        headers: { Authorization: `Bearer ${store.getState().auth.accessToken ?? ''}` },
        isCustomErrorHandler: true,
      })
        .then((data) => setFound(data.users))
        .catch(() => setFound([]));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const scheduleSoloSave = () => {
    const current = boardRef.current;
    const api = apiRef.current;
    if (!current || !api) return;
    if (soloTimerRef.current !== null) window.clearTimeout(soloTimerRef.current);
    soloTimerRef.current = window.setTimeout(() => {
      const sceneApi = apiRef.current;
      if (!sceneApi) return;
      void saveDocumentBoardScene(current.id, {
        elements: [...sceneApi.getSceneElementsIncludingDeleted()],
        files: asFiles(sceneApi.getFiles()),
      });
    }, 1500);
  };

  const absorbFiles = (files: Record<string, unknown>) => {
    const api = apiRef.current;
    if (!api) return;
    const normalized = asFiles(files);
    rememberFileSizes(normalized, sentFileSizesRef.current);
    const list = Object.values(normalized);
    if (list.length > 0) api.addFiles(list as object[]);
    lastFilesRef.current = filesSignature(asFiles(api.getFiles()));
  };

  const flushCollab = () => {
    flushTimerRef.current = null;
    if (applyingRef.current) {
      flushTimerRef.current = window.setTimeout(flushCollab, FLUSH_MS);
      return;
    }
    const api = apiRef.current;
    const excalidraw = modRef.current;
    if (!api || !excalidraw) return;
    lastFlushAtRef.current = Date.now();
    const elements = api.getSceneElementsIncludingDeleted();
    const changed = pendingElements(elements, sentVersionsRef.current);
    const files = asFiles(api.getFiles());
    const filesDelta = pendingFiles(files, sentFileSizesRef.current);
    lastVersionRef.current = excalidraw.getSceneVersion(elements as never);
    lastFilesRef.current = filesSignature(files);
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      if (changed.length > 0 || Object.keys(filesDelta).length > 0) scheduleSoloSave();
      return;
    }
    if (changed.length > 0) {
      ws.send(JSON.stringify({ type: 'elements', elements: changed }));
      rememberElementVersions(changed, sentVersionsRef.current);
    }
    if (Object.keys(filesDelta).length > 0) {
      ws.send(JSON.stringify({ type: 'files', files: filesDelta }));
      rememberFileSizes(filesDelta, sentFileSizesRef.current);
    }
  };

  const publishScene = () => {
    if (applyingRef.current) return;
    const api = apiRef.current;
    const excalidraw = modRef.current;
    if (!api || !excalidraw) return;
    const elements = api.getSceneElementsIncludingDeleted();
    const version = excalidraw.getSceneVersion(elements as never);
    const signature = filesSignature(asFiles(api.getFiles()));
    if (version === lastVersionRef.current && signature === lastFilesRef.current) return;
    const wait = FLUSH_MS - (Date.now() - lastFlushAtRef.current);
    if (wait <= 0) {
      flushCollab();
      return;
    }
    if (flushTimerRef.current !== null) return;
    flushTimerRef.current = window.setTimeout(flushCollab, wait);
  };

  const connect = () => {
    if (deniedRef.current || closedRef.current) return;
    const current = boardRef.current;
    const token = store.getState().auth.accessToken;
    if (!current || !token) return;
    const previous = wsRef.current;
    wsRef.current = null;
    previous?.close();
    const ws = new WebSocket(boardRelayUrl());
    wsRef.current = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'join', boardId: current.id, token }));
    };
    ws.onmessage = (event) => {
      let message: {
        type?: string;
        elements?: unknown[];
        files?: Record<string, unknown>;
        users?: { userId: number }[];
        userId?: number;
        name?: string;
        pointer?: { x: number; y: number; tool: 'pointer' | 'laser' };
        button?: 'up' | 'down';
        error?: string;
      };
      try {
        message = JSON.parse(String(event.data)) as typeof message;
      } catch {
        return;
      }
      const api = apiRef.current;
      const excalidraw = modRef.current;
      if (!api || !excalidraw) return;
      if ((message.type === 'ready' || message.type === 'elements') && message.elements) {
        applyingRef.current = true;
        const before = api.getSceneElementsIncludingDeleted().map((element) => ({
          id: element.id,
          version: element.version,
        }));
        const reconciled = excalidraw.reconcileElements(
          api.getSceneElementsIncludingDeleted() as never,
          message.elements as never,
          api.getAppState() as never,
        );
        api.updateScene({
          elements: reconciled,
          captureUpdate: excalidraw.CaptureUpdateAction.NEVER,
        });
        const scene = api.getSceneElementsIncludingDeleted();
        rememberAppliedScene(before, scene, sentVersionsRef.current);
        lastVersionRef.current = excalidraw.getSceneVersion(scene as never);
        if (message.type === 'ready' && message.files) absorbFiles(message.files);
        applyingRef.current = false;
        if (message.type === 'ready') {
          if (soloTimerRef.current !== null) window.clearTimeout(soloTimerRef.current);
          setLive(true);
          flushCollab();
        }
      }
      if (message.type === 'files' && message.files) {
        applyingRef.current = true;
        absorbFiles(message.files);
        applyingRef.current = false;
      }
      if (message.type === 'pointer' && message.userId && message.pointer) {
        collabRef.current.set(String(message.userId), {
          username: message.name,
          pointer: message.pointer,
          button: message.button,
          color: colorFor(message.userId),
        });
        api.updateScene({ collaborators: collabRef.current });
      }
      if (message.type === 'presence') {
        const ids = new Set((message.users ?? []).map((user) => String(user.userId)));
        for (const id of collabRef.current.keys()) {
          if (!ids.has(id)) collabRef.current.delete(id);
        }
        api.updateScene({ collaborators: collabRef.current });
      }
      if (message.type === 'error') {
        deniedRef.current = message.error === 'access_denied';
        setLive(false);
        ws.close();
      }
    };
    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      setLive(false);
      if (!closedRef.current && !deniedRef.current) {
        window.setTimeout(connect, 3000);
      }
    };
  };

  const saveTitle = async () => {
    if (!board?.canManage) return;
    const nextTitle = title.trim();
    if (nextTitle === '' || nextTitle === board.title) return;
    const next = await updateDocumentBoard(board.id, { title: nextTitle });
    setBoard(next);
    setTitle(next.title);
  };

  const saveParticipants = async (nextParticipants: DocumentBoardUser[]) => {
    if (!board?.canManage) return;
    setParticipants(nextParticipants);
    const next = await updateDocumentBoard(board.id, {
      userIds: nextParticipants.map((user) => user.id),
    });
    setParticipants(next.participants);
    setBoard(next);
  };

  if (failed) {
    return <p className="text-muted p-4 text-sm">Схема недоступна.</p>;
  }

  if (!board || !mod) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  const Excalidraw = mod.Excalidraw;
  const documentHref =
    board.documentId && board.documentDirection
      ? `/${board.documentDirection === 'incoming' ? 'document-in' : 'document-out'}?doc=${board.documentId}`
      : null;
  const taken = new Set([board.me.id, ...participants.map((user) => user.id)]);

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col">
      <div className="border-border flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <Button size="sm" variant="ghost" onPress={() => router.push(documentHref ?? '/document-boards')}>
          Назад
        </Button>
        {board.canManage ? (
          <TextField className="min-w-[12rem] flex-1" name="board-editor-title">
            <Label className="sr-only">Название</Label>
            <Input
              value={title}
              variant="secondary"
              onBlur={() => void saveTitle()}
              onChange={(event) => setTitle(event.target.value)}
            />
          </TextField>
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{board.title}</span>
        )}
        <span className="text-muted text-xs">{live ? 'Совместно' : 'Только сохранение'}</span>
        {documentHref ? (
          <Button size="sm" variant="ghost" onPress={() => router.push('/document-boards')}>
            Все схемы
          </Button>
        ) : null}
        {board.canManage ? (
          <Button size="sm" variant="ghost" onPress={() => setPeopleOpen((open) => !open)}>
            Участники ({participants.length})
          </Button>
        ) : null}
      </div>
      {peopleOpen && board.canManage ? (
        <div className="border-border flex flex-col gap-2 border-b px-3 py-2">
          <div className="flex flex-wrap gap-1">
            {participants.map((user) => (
              <Button
                key={user.id}
                size="sm"
                variant="secondary"
                onPress={() => void saveParticipants(participants.filter((item) => item.id !== user.id))}
              >
                {user.fullName} ×
              </Button>
            ))}
            {participants.length === 0 ? <span className="text-muted text-xs">Пока только вы</span> : null}
          </div>
          <TextField className="max-w-sm" name="board-participant-search">
            <Label className="sr-only">Найти сотрудника</Label>
            <Input
              placeholder="Найти сотрудника"
              value={query}
              variant="secondary"
              onChange={(event) => setQuery(event.target.value)}
            />
          </TextField>
          {found.filter((user) => !taken.has(user.id)).map((user) => (
            <button
              key={user.id}
              className="text-left text-sm"
              type="button"
              onClick={() => {
                setQuery('');
                setFound([]);
                void saveParticipants([...participants, user]);
              }}
            >
              {user.fullName}
            </button>
          ))}
        </div>
      ) : null}
      <div className="min-h-0 flex-1">
        <Excalidraw
          aiEnabled={false}
          excalidrawAPI={(api) => {
            const boardApi = api as unknown as BoardApi;
            apiRef.current = boardApi;
            const initialElements = boardApi.getSceneElementsIncludingDeleted();
            const initialFiles = asFiles(boardApi.getFiles());
            lastVersionRef.current = mod.getSceneVersion(initialElements as never);
            lastFilesRef.current = filesSignature(initialFiles);
            rememberElementVersions(initialElements, sentVersionsRef.current);
            rememberFileSizes(initialFiles, sentFileSizesRef.current);
            connect();
          }}
          initialData={{
            elements: board.scene.elements as never,
            files: asFiles(board.scene.files) as never,
          }}
          isCollaborating
          langCode="ru-RU"
          theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
          onChange={publishScene}
          onPointerUpdate={(payload) => {
            const now = Date.now();
            if (now - pointerAtRef.current < 50) return;
            pointerAtRef.current = now;
            const ws = wsRef.current;
            if (!ws || ws.readyState !== WebSocket.OPEN) return;
            ws.send(JSON.stringify({ type: 'pointer', pointer: payload.pointer, button: payload.button }));
          }}
        />
      </div>
    </div>
  );
}
