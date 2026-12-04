'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useAlert } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import {
  fetchFileGroup,
  fetchFileGroupEditorStatus,
  openFileGroupEditor,
  saveFileGroupEditor,
  type FileGroupDetail,
  type FileGroupEditorOpen,
} from '@/features/FileGroups/api';
import {
  buildFileGroupAccessNotice,
  isFileGroupAccessError,
  type FileGroupAccessEvent,
} from '@/features/FileGroups/fileGroupAccessNotice';
import { subscribeMercure } from '@/lib/mercure';
import { useAppSelector } from '@/redux/hooks';

interface DocsEditor {
  destroyEditor: () => void;
  refreshFile?: (config: object) => void;
}

type FileGroupRealtimeEvent = {
  type?: string;
  event?: string;
  senderId?: number;
};

/** Только события, которые могут отобрать права; upload/folder/rename не трогаем. */
const ACCESS_EVENTS = new Set(['member_removed', 'member_upload', 'writers_changed']);

function loadDocsApi(src: string): Promise<void> {
  if (window.DocsAPI) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('docsapi'));
    document.body.appendChild(script);
  });
}

export function FileGroupEditor({ groupId, fileId }: { groupId: number; fileId: number }) {
  const router = useRouter();
  const alertDialog = useAlert();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const searchParams = useSearchParams();
  const fromOffice = searchParams.get('from') === 'office';
  const folder = searchParams.get('folder');
  const backHref = fromOffice
    ? '/office'
    : folder && Number(folder) > 0
      ? `/file-groups/${groupId}?folder=${folder}`
      : `/file-groups/${groupId}`;
  const backLabel = fromOffice ? 'К офису' : 'К каталогу';
  const homeHref = fromOffice ? '/office' : '/file-groups';
  const [session, setSession] = useState<FileGroupEditorOpen | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const editorRef = useRef<DocsEditor | null>(null);
  const sessionRef = useRef<FileGroupEditorOpen | null>(null);
  const refreshingRef = useRef(false);
  const unsentRef = useRef(false);
  const dirtyRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const editModeRef = useRef(false);
  /** Каталог уже проверен: второй диалог об отзыве прав не открываем. */
  const accessLostRef = useRef(false);
  /** Название каталога и создатель — для текста диалога, когда detail уже не отдаётся. */
  const groupMetaRef = useRef<{ name: string; ownerName: string } | null>(null);

  const goBack = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  const leaveWithAccessNotice = useCallback(
    async (events: FileGroupAccessEvent[], href: string) => {
      if (accessLostRef.current) return;
      accessLostRef.current = true;
      const meta = groupMetaRef.current;
      await alertDialog(
        buildFileGroupAccessNotice(events, {
          groupName: meta?.name,
          ownerName: meta?.ownerName,
        }),
      );
      allowLeaveRef.current = true;
      editorRef.current?.destroyEditor();
      editorRef.current = null;
      router.push(href);
    },
    [alertDialog, router],
  );

  /** Пинг каталога: права могли снять прямо во время работы в редакторе. */
  const checkAccess = useCallback(
    async (deleted: boolean) => {
      if (accessLostRef.current) return;
      if (deleted) {
        await leaveWithAccessNotice([{ kind: 'deleted' }], homeHref);
        return;
      }
      try {
        const detail: FileGroupDetail = await fetchFileGroup(groupId, undefined, { silent: true });
        groupMetaRef.current = {
          name: detail.group.name,
          ownerName: detail.group.owner.fullName,
        };
        if (sessionRef.current?.mode !== 'edit') return;
        const file = detail.files.find((item) => item.id === fileId);
        if (file && !file.canWrite) {
          await leaveWithAccessNotice([{ kind: 'edit', fileNames: [file.name] }], backHref);
        }
      } catch (error) {
        if (isFileGroupAccessError(error)) {
          await leaveWithAccessNotice([{ kind: 'catalog' }], homeHref);
        }
      }
    },
    [backHref, fileId, groupId, homeHref, leaveWithAccessNotice],
  );

  useEffect(() => {
    editModeRef.current = session?.mode === 'edit';
  }, [session]);

  useEffect(() => {
    let cancelled = false;
    void fetchFileGroup(groupId, undefined, { silent: true })
      .then((detail) => {
        if (!cancelled) {
          groupMetaRef.current = {
            name: detail.group.name,
            ownerName: detail.group.owner.fullName,
          };
        }
      })
      .catch(() => {
        // без метаданных текст диалога будет без названия каталога
      });
    void (async () => {
      try {
        const opened = await openFileGroupEditor(groupId, fileId);
        if (!cancelled) {
          sessionRef.current = opened;
          setSession(opened);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fileId, groupId]);

  // Отзыв прав виден сразу: бэк уже закрыл сессию OnlyOffice, диалог объясняет почему.
  useEffect(() => {
    return subscribeMercure(`/file-groups/${groupId}`, {
      onMessage: (raw) => {
        let data: FileGroupRealtimeEvent;
        try {
          data = JSON.parse(raw) as FileGroupRealtimeEvent;
        } catch {
          return;
        }
        if (data.type !== 'catalog_changed' && data.type !== 'group_deleted') return;
        if (currentUserId != null && data.senderId === currentUserId) return;
        if (
          data.type === 'catalog_changed' &&
          data.event != null &&
          !ACCESS_EVENTS.has(data.event)
        ) {
          return;
        }
        void checkAccess(data.type === 'group_deleted');
      },
    });
  }, [checkAccess, currentUserId, groupId]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void (async () => {
      try {
        await loadDocsApi('/onlyoffice/web-apps/apps/api/documents/api.js');
        if (cancelled || !window.DocsAPI) return;
        editorRef.current?.destroyEditor();
        editorRef.current = new window.DocsAPI.DocEditor('file-group-editor', {
          ...session.config,
          events: {
            onDocumentStateChange: (event: { data: boolean }) => {
              unsentRef.current = event.data;
              if (event.data && session.mode === 'edit') {
                dirtyRef.current = true;
                allowLeaveRef.current = false;
              }
            },
            onRequestRefreshFile: () => {
              if (refreshingRef.current) return;
              refreshingRef.current = true;
              void openFileGroupEditor(groupId, fileId, true)
                .then((opened) => {
                  if (cancelled || opened.config.document.key === sessionRef.current?.config.document.key) return;
                  sessionRef.current = opened;
                  editorRef.current?.refreshFile?.(opened.config);
                })
                .catch(() => {
                  if (!cancelled) window.location.reload();
                })
                .finally(() => {
                  refreshingRef.current = false;
                });
            },
          },
        });
      } catch {
        if (!cancelled) {
          setFailed(true);
          toast.error('Не удалось открыть редактор');
        }
      }
    })();
    return () => {
      cancelled = true;
      editorRef.current?.destroyEditor();
      editorRef.current = null;
    };
  }, [fileId, groupId, session]);

  useEffect(() => {
    const unsaved = () => editModeRef.current && dirtyRef.current && !allowLeaveRef.current;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsaved()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = (event: MouseEvent) => {
      if (!unsaved() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      if (window.confirm('Файл не сохранён. Уйти без сохранения?')) {
        allowLeaveRef.current = true;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  const handleClose = useCallback(() => {
    if (editModeRef.current && dirtyRef.current && !window.confirm('Файл не сохранён. Уйти без сохранения?')) return;
    allowLeaveRef.current = true;
    setClosing(true);
    editorRef.current?.destroyEditor();
    editorRef.current = null;
    goBack();
  }, [goBack]);

  const handleSave = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    setSaving(true);
    try {
      const deadline = Date.now() + 10_000;
      while (Date.now() < deadline && unsentRef.current) {
        await new Promise((resolve) => window.setTimeout(resolve, 200));
      }
      const saved = await saveFileGroupEditor(groupId, fileId, current);
      let acked = saved.saveAck;
      const started = Date.now();
      while (!acked && Date.now() - started < 20_000) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        acked = (await fetchFileGroupEditorStatus(groupId, fileId, saved.saveId)).saveAck;
      }
      if (!acked) {
        toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
        return;
      }
      dirtyRef.current = false;
      allowLeaveRef.current = true;
      editorRef.current?.destroyEditor();
      editorRef.current = null;
      goBack();
    } catch (error) {
      if (isFileGroupAccessError(error)) {
        await leaveWithAccessNotice(
          [{ kind: 'edit', fileNames: [current.config.document.title] }],
          backHref,
        );
      }
      // остальное apiFetch уже показал тостом
    } finally {
      setSaving(false);
    }
  }, [backHref, fileId, goBack, groupId, leaveWithAccessNotice]);

  if (failed) {
    return (
      <div className="space-y-3 p-4">
        <p className="text-sm">Редактор недоступен.</p>
        <Button size="sm" variant="secondary" onPress={goBack}>
          {backLabel}
        </Button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex h-dvh items-center justify-center" data-fullscreen-detail="">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  return (
    <div
      className="bg-background flex h-dvh min-h-0 flex-col overflow-hidden [&_iframe]:block [&_iframe]:h-auto [&_iframe]:min-h-0 [&_iframe]:w-full [&_iframe]:flex-1 [&_iframe]:border-0"
      data-fullscreen-detail=""
    >
      <div className="bg-background flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
        <span className="min-w-0 truncate text-sm">{session.config.document.title}</span>
        {session.mode === 'view' ? <span className="text-muted shrink-0 text-xs">Просмотр</span> : null}
        <Button
          className="ml-auto"
          size="sm"
          variant="secondary"
          isDisabled={saving}
          isPending={closing}
          onPress={() => void handleClose()}
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              Закрыть
            </>
          )}
        </Button>
        {session.mode === 'edit' ? (
          <Button size="sm" variant="primary" isDisabled={closing} isPending={saving} onPress={() => void handleSave()}>
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                Сохранить
              </>
            )}
          </Button>
        ) : null}
      </div>
      <div id="file-group-editor" className="min-h-0 w-full flex-1" />
    </div>
  );
}
