'use client';

import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { documentsFlowUrl } from '@/features/DocumentsFlow/documentsFlowApi';
import { apiFetch } from '@/lib/api';
import { store } from '@/redux/store';

import {
  boardServerUrl,
  fetchDocumentBoard,
  revokeDocumentBoardUsers,
  saveDocumentBoardScene,
  updateDocumentBoard,
  type DocumentBoardDetail,
  type DocumentBoardScene,
  type DocumentBoardUser,
} from './boardApi';

type BoardEditor = {
  setTheme: (theme: 'light' | 'dark') => void;
  destroy: () => void;
};

declare global {
  interface Window {
    BoardAPI?: {
      Editor: new (
        elementId: string,
        config: {
          boardId: number;
          token: string;
          theme: 'light' | 'dark';
          scene: DocumentBoardScene;
        },
      ) => BoardEditor;
    };
  }
}

function loadBoardApi(src: string): Promise<void> {
  if (window.BoardAPI) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('board api'));
    document.body.appendChild(script);
  });
}

function themeOf(resolvedTheme: string | undefined): 'light' | 'dark' {
  return resolvedTheme === 'dark' ? 'dark' : 'light';
}

export function DocumentBoardEditor({ boardId }: { boardId: number }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [board, setBoard] = useState<DocumentBoardDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [editorFailed, setEditorFailed] = useState(false);
  const [title, setTitle] = useState('');
  const [participants, setParticipants] = useState<DocumentBoardUser[]>([]);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<DocumentBoardUser[]>([]);
  const [live, setLive] = useState(false);
  const editorRef = useRef<BoardEditor | null>(null);
  const boardRef = useRef<DocumentBoardDetail | null>(null);
  const themeRef = useRef(resolvedTheme);
  boardRef.current = board;
  themeRef.current = resolvedTheme;

  useEffect(() => {
    let cancelled = false;
    setBoard(null);
    setFailed(false);
    setEditorFailed(false);
    setLive(false);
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
    return () => {
      cancelled = true;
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

  useEffect(() => {
    const current = boardRef.current;
    const token = store.getState().auth.accessToken;
    if (!current || !token) return;
    const host = document.getElementById('document-board-editor');
    if (!host) return;

    let disposed = false;
    let saveTimer: number | null = null;
    let pendingScene: DocumentBoardScene | null = null;
    let writeId = 0;
    let tail: Promise<void> = Promise.resolve();
    const commit = (scene: DocumentBoardScene, keepalive = false, quiet = false) => {
      pendingScene = null;
      const id = ++writeId;
      const run = () =>
        saveDocumentBoardScene(current.id, scene, { keepalive, quiet: keepalive || quiet });
      const op = tail.then(run, run);
      tail = op.then(
        () => undefined,
        () => undefined,
      );
      void op.catch(() => {
        if (keepalive || id !== writeId || pendingScene) return;
        pendingScene = scene;
        saveTimer = window.setTimeout(() => {
          saveTimer = null;
          if (id === writeId && pendingScene === scene) commit(scene, false, true);
        }, 2000);
      });
    };
    const flushPending = (keepalive: boolean) => {
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      saveTimer = null;
      if (pendingScene) commit(pendingScene, keepalive);
    };
    const onSave = (event: Event) => {
      const detail = (event as CustomEvent<{ elements?: unknown[]; files?: Record<string, unknown> }>).detail;
      if (!detail || !Array.isArray(detail.elements)) return;
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      const elements = detail.elements;
      const files =
        detail.files && typeof detail.files === 'object' && !Array.isArray(detail.files) ? detail.files : {};
      pendingScene = { elements, files };
      if (disposed) {
        flushPending(false);
        return;
      }
      saveTimer = window.setTimeout(() => {
        saveTimer = null;
        if (pendingScene) commit(pendingScene);
      }, 1500);
    };
    // ponytail: pagehide PUT uses fetch keepalive, browsers cap that body near 64KB. A larger scene stays on the relay.
    const onPageHide = () => flushPending(true);
    const onLive = (event: Event) => {
      setLive((event as CustomEvent<{ live?: boolean }>).detail?.live === true);
    };
    host.addEventListener('board-save', onSave);
    host.addEventListener('board-live', onLive);
    window.addEventListener('pagehide', onPageHide);

    void loadBoardApi(`${boardServerUrl()}/api.js`)
      .then(() => {
        if (disposed || !window.BoardAPI) return;
        const editor = new window.BoardAPI.Editor('document-board-editor', {
          boardId: current.id,
          token,
          theme: themeOf(themeRef.current),
          scene: current.scene,
        });
        if (disposed) {
          editor.destroy();
          return;
        }
        editorRef.current = editor;
      })
      .catch(() => {
        if (!disposed) setEditorFailed(true);
      });

    return () => {
      disposed = true;
      window.removeEventListener('pagehide', onPageHide);
      flushPending(false);
      editorRef.current?.destroy();
      editorRef.current = null;
      window.setTimeout(() => {
        flushPending(false);
        host.removeEventListener('board-save', onSave);
        host.removeEventListener('board-live', onLive);
      }, 0);
    };
  }, [board?.id]);

  useEffect(() => {
    editorRef.current?.setTheme(themeOf(resolvedTheme));
  }, [resolvedTheme]);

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
    const removed = participants
      .filter((user) => !nextParticipants.some((item) => item.id === user.id))
      .map((user) => user.id);
    setParticipants(nextParticipants);
    const next = await updateDocumentBoard(board.id, {
      userIds: nextParticipants.map((user) => user.id),
    });
    setParticipants(next.participants);
    setBoard(next);
    if (removed.length > 0) await revokeDocumentBoardUsers(board.id, removed);
  };

  if (failed) {
    return <p className="text-muted p-4 text-sm">Схема недоступна.</p>;
  }

  if (!board) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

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
          {found
            .filter((user) => !taken.has(user.id))
            .map((user) => (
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
      {editorFailed ? (
        <p className="text-muted p-4 text-sm">Редактор схем недоступен.</p>
      ) : (
        <div id="document-board-editor" className="relative min-h-0 flex-1" />
      )}
    </div>
  );
}
