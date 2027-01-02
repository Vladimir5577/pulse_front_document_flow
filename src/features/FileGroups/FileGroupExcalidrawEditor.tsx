'use client';

import { ArrowRotateRight, TriangleExclamation } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useCallback, useEffect, useRef, useState } from 'react';

import { DiagramIcon } from '@/components/Icons/DiagramIcon';
import { toast } from '@/components/Toast';
import {
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from '@/features/FileGroups/fileGroupAccessNotice';
import {
  loadExternalScript,
  useFileGroupEditorGuard,
} from '@/features/FileGroups/useFileGroupEditorGuard';
import { refreshTokenWithLock } from '@/lib/api';
import { isDarkAppTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import {
  fetchFileGroupExcalidrawThunk,
  saveFileGroupExcalidrawThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import { store } from '@/redux/store';
import type {
  FileGroupExcalidrawFile,
  FileGroupExcalidrawScene,
} from '@/types/features/fileGroups';

type BoardEditor = {
  setTheme: (theme: 'light' | 'dark') => void;
  setToken?: (token: string) => void;
  save: (requestId: string) => void;
  destroy: () => void;
};

type SaveResultDetail = {
  requestId?: string;
  ok?: boolean;
  error?: string;
  fallback?: boolean;
  scene?: FileGroupExcalidrawScene;
};

type SaveResolver = (detail: SaveResultDetail) => void;

declare global {
  interface Window {
    BoardAPI?: {
      Editor: new (
        elementId: string,
        config: {
          groupId: number;
          fileId: number;
          token: string;
          canWrite: boolean;
          theme: 'light' | 'dark';
          scene: FileGroupExcalidrawScene;
        },
      ) => BoardEditor;
    };
  }
}

function themeOf(resolvedTheme: string | undefined): 'light' | 'dark' {
  return isDarkAppTheme(resolvedTheme) ? 'dark' : 'light';
}

function normalizeScene(scene: FileGroupExcalidrawScene | undefined): FileGroupExcalidrawScene {
  const files = scene?.files;
  const appState = scene?.appState;
  return {
    elements: Array.isArray(scene?.elements) ? scene.elements : [],
    appState: appState && typeof appState === 'object' && !Array.isArray(appState) ? appState : {},
    files: files && typeof files === 'object' && !Array.isArray(files) ? files : {},
  };
}

function isTooLargeError(error: unknown): boolean {
  const err = error as { status?: number; message?: string } | null;
  return err?.status === 413 || err?.message === 'file_group_file_too_large';
}

export function FileGroupExcalidrawEditor({
  groupId,
  fileId,
  backHref,
  initialGroupMeta,
}: {
  groupId: number;
  fileId: number;
  backHref: string;
  initialGroupMeta: { name: string; ownerName: string } | null;
}) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { resolvedTheme } = useTheme();

  const [file, setFile] = useState<FileGroupExcalidrawFile | null>(null);
  const [failed, setFailed] = useState(false);
  const [editorFailed, setEditorFailed] = useState(false);
  const [live, setLive] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);

  const editorRef = useRef<BoardEditor | null>(null);
  const fileRef = useRef<FileGroupExcalidrawFile | null>(null);
  const themeRef = useRef(resolvedTheme);
  const canWriteRef = useRef(false);
  const dirtyRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const checkAccessRef = useRef<(deleted: boolean) => Promise<boolean>>(async () => false);
  const leaveWithAccessNoticeRef = useRef<(events: FileGroupAccessEvent[], href: string) => Promise<void>>(
    async () => undefined,
  );
  const saveSeqRef = useRef(0);
  const pendingSavesRef = useRef<Map<string, SaveResolver>>(new Map());

  useEffect(() => {
    fileRef.current = file;
    canWriteRef.current = file?.canWrite === true;
  }, [file]);

  const goBack = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  const { checkAccess, leaveWithAccessNotice } = useFileGroupEditorGuard({
    groupId,
    fileId,
    backHref,
    initialGroupMeta,
    getFileTitle: () => fileRef.current?.name,
    isEditing: () => canWriteRef.current,
    isDirty: () => dirtyRef.current,
    allowLeaveRef,
    destroyEditor: () => {
      editorRef.current?.destroy();
      editorRef.current = null;
    },
    destroyBeforeAlert: true,
  });

  useEffect(() => {
    checkAccessRef.current = checkAccess;
    leaveWithAccessNoticeRef.current = leaveWithAccessNotice;
  }, [checkAccess, leaveWithAccessNotice]);

  useEffect(() => {
    let cancelled = false;
    setFile(null);
    setFailed(false);
    setEditorFailed(false);
    setLive(false);
    setDirty(false);
    dirtyRef.current = false;
    allowLeaveRef.current = false;
    void dispatch(fetchFileGroupExcalidrawThunk(groupId, fileId))
      .then((loaded) => {
        if (!cancelled) setFile(loaded);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, fileId, groupId]);

  useEffect(() => {
    const current = fileRef.current;
    const token = store.getState().auth.accessToken;
    if (!current || current.id !== fileId || current.groupId !== groupId || !token) return;
    const host = document.getElementById('file-group-excalidraw-editor');
    if (!host) return;
    const pendingSaves = pendingSavesRef.current;

    let disposed = false;
    let currentToken = token;
    let refreshingToken = false;

    const onLive = (event: Event) => {
      setLive((event as CustomEvent<{ live?: boolean }>).detail?.live === true);
    };
    const onDirty = (event: Event) => {
      const nextDirty = (event as CustomEvent<{ dirty?: boolean }>).detail?.dirty === true && current.canWrite;
      dirtyRef.current = nextDirty;
      if (nextDirty) allowLeaveRef.current = false;
      setDirty(nextDirty);
    };
    const onSaveResult = (event: Event) => {
      const detail = (event as CustomEvent<SaveResultDetail>).detail;
      const requestId = detail?.requestId;
      if (!requestId) return;
      const resolve = pendingSaves.get(requestId);
      if (!resolve) return;
      pendingSaves.delete(requestId);
      resolve(detail);
    };
    const onRevoked = (event: Event) => {
      const reason = (event as CustomEvent<{ error?: string }>).detail?.error;
      void (async () => {
        if (await checkAccessRef.current(false)) return;
        if (reason !== 'room_closed') return;
        // dropRoom срабатывает до em->flush() на бэкенде: даём БД зафиксировать удаление.
        await new Promise((resolve) => window.setTimeout(resolve, 350));
        if (disposed) return;
        if (await checkAccessRef.current(false)) return;
        await leaveWithAccessNoticeRef.current(
          [{ kind: 'file_deleted', fileName: fileRef.current?.name }],
          backHref,
        );
      })();
    };
    const onTokenExpired = () => {
      if (refreshingToken) return;
      refreshingToken = true;
      void refreshTokenWithLock(currentToken)
        .then((status) => {
          if (disposed || status !== 'ok') return;
          const nextToken = store.getState().auth.accessToken;
          if (!nextToken) return;
          currentToken = nextToken;
          editorRef.current?.setToken?.(nextToken);
        })
        .finally(() => {
          refreshingToken = false;
        });
    };

    host.addEventListener('board-live', onLive);
    host.addEventListener('board-dirty', onDirty);
    host.addEventListener('board-save-result', onSaveResult);
    host.addEventListener('board-revoked', onRevoked);
    host.addEventListener('board-token-expired', onTokenExpired);

    void loadExternalScript('/excalidraw/api.js', () => Boolean(window.BoardAPI), 'board api')
      .then(() => {
        if (disposed || !window.BoardAPI) return;
        const editor = new window.BoardAPI.Editor('file-group-excalidraw-editor', {
          groupId,
          fileId,
          token: currentToken,
          canWrite: current.canWrite,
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
      for (const resolve of pendingSaves.values()) {
        resolve({ ok: false, error: 'cancelled' });
      }
      pendingSaves.clear();
      editorRef.current?.destroy();
      editorRef.current = null;
      host.removeEventListener('board-live', onLive);
      host.removeEventListener('board-dirty', onDirty);
      host.removeEventListener('board-save-result', onSaveResult);
      host.removeEventListener('board-revoked', onRevoked);
      host.removeEventListener('board-token-expired', onTokenExpired);
    };
  }, [backHref, file?.id, fileId, groupId]);

  useEffect(() => {
    themeRef.current = resolvedTheme;
    editorRef.current?.setTheme(themeOf(resolvedTheme));
  }, [resolvedTheme]);

  const handleClose = useCallback(() => {
    if (
      canWriteRef.current &&
      dirtyRef.current &&
      !window.confirm('Файл не сохранён. Уйти без сохранения?')
    ) {
      return;
    }
    allowLeaveRef.current = true;
    setClosing(true);
    editorRef.current?.destroy();
    editorRef.current = null;
    goBack();
  }, [goBack]);

  const handleSave = useCallback(async () => {
    const editor = editorRef.current;
    if (!editor || !canWriteRef.current) return;
    setSaving(true);
    const requestId = `save-${++saveSeqRef.current}`;
    try {
      const result = await new Promise<SaveResultDetail>((resolve) => {
        const timer = window.setTimeout(() => {
          pendingSavesRef.current.delete(requestId);
          resolve({ ok: false, error: 'timeout' });
        }, 20_000);
        pendingSavesRef.current.set(requestId, (detail) => {
          window.clearTimeout(timer);
          resolve(detail);
        });
        editor.save(requestId);
      });

      if (result.fallback && result.scene) {
        await dispatch(saveFileGroupExcalidrawThunk(groupId, fileId, normalizeScene(result.scene)));
      } else if (!result.ok) {
        throw { code: result.error, fromRelay: true };
      }

      dirtyRef.current = false;
      setDirty(false);
      allowLeaveRef.current = true;
      editorRef.current?.destroy();
      editorRef.current = null;
      goBack();
    } catch (error) {
      const relay = error as { code?: string; fromRelay?: boolean } | null;
      if (relay?.code === 'file_group_file_too_large' || isTooLargeError(error)) {
        toast.error('Файл больше 10 МБ', {
          description: 'Уменьшите объём схемы или удалите лишние картинки и попробуйте снова.',
        });
        return;
      }
      if (relay?.code === 'access_denied' || isFileGroupAccessError(error)) {
        if (await checkAccessRef.current(false)) return;
      }
      toast.error('Файл не сохранился', {
        description: relay?.fromRelay
          ? 'Редактор не подтвердил запись. Попробуйте ещё раз.'
          : 'Не удалось записать файл. Попробуйте ещё раз.',
      });
    } finally {
      setSaving(false);
    }
  }, [dispatch, fileId, goBack, groupId]);

  if (failed) {
    return (
      <div className="flex h-dvh items-center justify-center p-4" data-fullscreen-detail="">
        <div className="border-border bg-surface flex max-w-sm flex-col items-center gap-3 rounded-2xl border p-8 text-center shadow-surface">
          <div className="bg-danger/10 text-danger grid size-12 place-items-center rounded-2xl">
            <TriangleExclamation className="size-6" />
          </div>
          <div>
            <h1 className="text-base font-semibold">Схема недоступна</h1>
            <p className="text-muted mt-1 text-sm text-pretty">
              Возможно, доступ отозван или файл был удалён.
            </p>
          </div>
          <Button size="sm" variant="secondary" onPress={goBack}>
            К каталогу
          </Button>
        </div>
      </div>
    );
  }

  if (!file) {
    return (
      <div className="flex h-dvh items-center justify-center" data-fullscreen-detail="">
        <Spinner color="accent" size="lg" />
      </div>
    );
  }

  return (
    <div
      className="bg-background flex h-dvh min-h-0 flex-col overflow-hidden"
      data-fullscreen-detail=""
    >
      <div className="bg-background flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
        <DiagramIcon aria-hidden className="size-4 shrink-0 text-[color:var(--analytics-series-violet)]" />
        <span className="min-w-0 truncate text-sm" title={file.name}>
          {file.name}
        </span>
        {file.canWrite ? (
          <Chip color={live ? 'success' : 'default'} size="sm" variant="soft">
            <span
              aria-hidden
              className={cn('size-1.5 rounded-full', live ? 'bg-success' : 'bg-muted')}
            />
            {live ? 'Совместно' : 'Локально'}
          </Chip>
        ) : (
          <span className="text-muted shrink-0 text-xs">Просмотр</span>
        )}
        <Button
          className="ml-auto"
          size="sm"
          variant="secondary"
          isDisabled={saving}
          isPending={closing}
          onPress={handleClose}
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              Закрыть
            </>
          )}
        </Button>
        {file.canWrite ? (
          <Button
            className={!dirty ? 'text-muted' : undefined}
            size="sm"
            variant={dirty ? 'primary' : 'tertiary'}
            isDisabled={!dirty || closing || editorFailed}
            isPending={saving}
            onPress={() => void handleSave()}
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                Сохранить
              </>
            )}
          </Button>
        ) : null}
      </div>

      {editorFailed ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <div className="border-border bg-surface flex max-w-sm flex-col items-center gap-3 rounded-2xl border p-8 text-center shadow-surface">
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
        <div id="file-group-excalidraw-editor" className="relative min-h-0 w-full flex-1" />
      )}
    </div>
  );
}
