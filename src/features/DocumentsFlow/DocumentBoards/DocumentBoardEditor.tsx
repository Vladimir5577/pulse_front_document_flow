'use client';

import {
  ArrowLeft,
  ArrowRotateRight,
  Clock,
  CrownDiamond,
  FileText,
  Persons,
  Shapes3,
  TriangleExclamation,
} from '@gravity-ui/icons';
import { Button, Chip, Input, Label, Spinner, TextField } from '@heroui/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';

import { isDarkAppTheme } from '@/lib/theme';
import { cn, formatDateHumanized } from '@/lib/utils';
import { store } from '@/redux/store';

import {
  boardServerUrl,
  fetchDocumentBoard,
  saveDocumentBoardParticipants,
  saveDocumentBoardScene,
  updateDocumentBoard,
  type DocumentBoardDetail,
  type DocumentBoardScene,
  type DocumentBoardUser,
} from './boardApi';
import { DocumentBoardParticipantsDialog } from './DocumentBoardParticipantsDialog';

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
  return isDarkAppTheme(resolvedTheme) ? 'dark' : 'light';
}

/** Свежая схема приходит с `files: []`; Excalidraw ждёт объект и без него не рисует доску. */
function normalizeScene(scene: DocumentBoardScene | undefined): DocumentBoardScene {
  const files = scene?.files;
  return {
    elements: Array.isArray(scene?.elements) ? scene.elements : [],
    files: files && typeof files === 'object' && !Array.isArray(files) ? files : {},
  };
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
  const [live, setLive] = useState(false);
  const editorRef = useRef<BoardEditor | null>(null);
  const boardRef = useRef<DocumentBoardDetail | null>(null);
  const themeRef = useRef(resolvedTheme);

  useEffect(() => {
    boardRef.current = board;
  }, [board]);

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
          scene: normalizeScene(current.scene),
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
    themeRef.current = resolvedTheme;
    editorRef.current?.setTheme(themeOf(resolvedTheme));
  }, [resolvedTheme]);

  const saveTitle = async () => {
    if (!board?.canManage) return;
    const nextTitle = title.trim();
    if (nextTitle === '') {
      setTitle(board.title);
      return;
    }
    if (nextTitle === board.title) return;
    try {
      const next = await updateDocumentBoard(board.id, { title: nextTitle });
      setBoard((current) => (current ? { ...current, ...next, scene: current.scene } : current));
      setTitle(next.title);
    } catch {
      setTitle(board.title);
    }
  };

  const saveParticipants = async (nextParticipants: DocumentBoardUser[]) => {
    if (!board?.canManage) return;
    setParticipants(nextParticipants);
    const next = await saveDocumentBoardParticipants(board, nextParticipants);
    setParticipants(next.participants);
    setBoard(next);
  };

  if (failed) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center p-4">
        <div className="border-border bg-surface flex max-w-sm flex-col items-center gap-3 rounded-2xl border p-8 text-center shadow-sm">
          <div className="bg-danger/10 text-danger grid size-12 place-items-center rounded-2xl">
            <TriangleExclamation className="size-6" />
          </div>
          <div>
            <h1 className="text-base font-semibold">Схема недоступна</h1>
            <p className="text-muted mt-1 text-sm text-pretty">
              Возможно, доступ отозван или схема была удалена.
            </p>
          </div>
          <Button size="sm" variant="secondary" onPress={() => router.push('/excalidraw-diagrams')}>
            <ArrowLeft className="size-4" />
            Все схемы
          </Button>
        </div>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] flex-col items-center justify-center gap-3">
        <Spinner color="accent" size="lg" />
        <p className="text-muted text-sm">Открываем схему…</p>
      </div>
    );
  }

  const documentHref =
    board.documentId && board.documentDirection
      ? `/${board.documentDirection === 'incoming' ? 'document-in' : 'document-out'}?doc=${board.documentId}`
      : null;

  return (
    <div className="bg-surface flex h-[calc(100dvh-4rem)] min-h-0 flex-col">
      <header className="border-separator/60 bg-surface relative z-10 shrink-0 border-b">
        <div
          aria-hidden="true"
          className="from-accent/10 pointer-events-none absolute inset-0 bg-gradient-to-r via-transparent to-transparent"
        />
        <div className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 md:px-4">
          <Button
            id="tour-planning-back"
            className="text-muted -ml-2 shrink-0"
            size="sm"
            variant="ghost"
            onPress={() => router.push('/excalidraw-diagrams')}
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Все схемы</span>
          </Button>

          <span aria-hidden className="bg-separator/60 hidden h-7 w-px sm:block" />

          <div className="bg-accent/10 text-accent ring-accent/15 grid size-9 shrink-0 place-items-center rounded-xl ring-1">
            <Shapes3 className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div id="tour-planning-title">
              {board.canManage ? (
                <TextField className="block w-full max-w-md" name="board-editor-title">
                  <Label className="sr-only">Название схемы</Label>
                  <Input
                    className="h-8 text-sm font-semibold"
                    value={title}
                    variant="secondary"
                    onBlur={() => void saveTitle()}
                    onChange={(event) => setTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur();
                    }}
                  />
                </TextField>
              ) : (
                <h1 className="truncate text-sm font-semibold">{board.title}</h1>
              )}
            </div>

            <div
              id="tour-planning-meta"
              className="text-muted mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs"
            >
              {board.author && board.author.id !== board.me.id ? (
                <>
                  <span className="hidden min-w-0 items-center gap-1 md:inline-flex">
                    <CrownDiamond className="text-accent size-3.5 shrink-0" />
                    <span className="max-w-[18rem] truncate">Автор: {board.author.fullName}</span>
                  </span>
                  <span aria-hidden className="hidden md:inline">·</span>
                </>
              ) : null}
              {documentHref ? (
                <Link
                  className="hover:text-accent inline-flex min-w-0 items-center gap-1 transition-colors"
                  href={documentHref}
                >
                  <FileText className="size-3.5 shrink-0" />
                  <span className="max-w-[22rem] truncate">Документ: {board.documentName}</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <FileText className="size-3.5 shrink-0" />
                  Без документа
                </span>
              )}
              <span aria-hidden className="hidden sm:inline">·</span>
              <span className="inline-flex shrink-0 items-center gap-1">
                <Clock className="size-3.5 shrink-0" />
                <span className="hidden sm:inline">Изменена&nbsp;</span>
                {formatDateHumanized(board.updatedAt)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span id="tour-planning-status" className="hidden shrink-0 md:inline-flex">
              <Chip color={live ? 'success' : 'default'} size="sm" variant="soft">
                <span
                  aria-hidden
                  className={cn('size-1.5 rounded-full', live ? 'bg-success' : 'bg-muted')}
                />
                {live ? 'Совместно' : 'Только сохранение'}
              </Chip>
            </span>
            {board.canManage ? (
              <Button id="tour-planning-people" size="sm" variant="secondary" onPress={() => setPeopleOpen(true)}>
                <Persons className="size-4" />
                <span className="hidden md:inline">Участники</span>
                <Chip color="default" size="sm" variant="soft" className="ms-0.5">
                  {participants.length}
                </Chip>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      {editorFailed ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="border-border bg-surface flex max-w-sm flex-col items-center gap-3 rounded-2xl border p-8 text-center shadow-sm">
            <div className="bg-warning/10 text-warning grid size-12 place-items-center rounded-2xl">
              <TriangleExclamation className="size-6" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Редактор не загрузился</h2>
              <p className="text-muted mt-1 text-sm text-pretty">
                Не удалось подключиться к сервису схем. Проверьте соединение и попробуйте ещё раз.
              </p>
            </div>
            <Button size="sm" variant="secondary" onPress={() => window.location.reload()}>
              <ArrowRotateRight className="size-4" />
              Обновить страницу
            </Button>
          </div>
        </div>
      ) : (
        <div id="document-board-editor" className="relative min-h-0 flex-1" />
      )}

      {board.canManage ? (
        <DocumentBoardParticipantsDialog
          isOpen={peopleOpen}
          author={board.author}
          me={board.me}
          participants={participants}
          onOpenChange={setPeopleOpen}
          onParticipantsChange={saveParticipants}
        />
      ) : null}
    </div>
  );
}
