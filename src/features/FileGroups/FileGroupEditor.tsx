'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { fileGroupBasePath } from '@/features/FileGroups/buildFileGroupContextMenu';
import { isFileGroupAccessError } from '@/features/FileGroups/fileGroupAccessNotice';
import { FileGroupExcalidrawEditor } from '@/features/FileGroups/FileGroupExcalidrawEditor';
import { isExcalidrawFile, isOfficeFile } from '@/features/FileGroups/fileGroupUtils';
import {
  loadExternalScript,
  useFileGroupEditorGuard,
} from '@/features/FileGroups/useFileGroupEditorGuard';
import {
  fetchFileGroupDetail,
  fetchFileGroupEditorStatusThunk,
  openFileGroupEditorThunk,
  saveFileGroupEditorThunk,
} from '@/redux/fileGroups/fileGroupsThunk';
import { useAppDispatch } from '@/redux/hooks';
import type { FileGroupEditorOpen } from '@/types/features/fileGroups';

interface DocsEditor {
  destroyEditor: () => void;
  refreshFile?: (config: object) => void;
}

export function FileGroupEditor({ groupId, fileId }: { groupId: number; fileId: number }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const folderParam = useSearchParams().get('folder');
  const parsedFolder = folderParam ? Number.parseInt(folderParam, 10) : NaN;
  const folderQuery =
    Number.isFinite(parsedFolder) && parsedFolder > 0 ? `?folder=${parsedFolder}` : '';
  const fallbackBackHref = `/file-groups/${groupId}${folderQuery}`;

  const [resolved, setResolved] = useState<{
    kind: 'office' | 'excalidraw';
    backHref: string;
    groupMeta: { name: string; ownerName: string };
  } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setResolved(null);
    setFailed(false);
    void dispatch(fetchFileGroupDetail(groupId, undefined, { silent: true }))
      .then((detail) => {
        if (cancelled) return;
        const file = detail.files.find((item) => item.id === fileId);
        if (!file) {
          setFailed(true);
          return;
        }
        const backHref = `${fileGroupBasePath(detail.group)}${folderQuery}`;
        const groupMeta = {
          name: detail.group.name,
          ownerName: detail.group.owner.fullName,
        };
        if (isExcalidrawFile(file.name)) {
          setResolved({ kind: 'excalidraw', backHref, groupMeta });
          return;
        }
        if (isOfficeFile(file.name)) {
          setResolved({ kind: 'office', backHref, groupMeta });
          return;
        }
        setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, fileId, folderQuery, groupId]);

  if (failed) {
    return (
      <div className="space-y-3 p-4" data-fullscreen-detail="">
        <p className="text-sm">Редактор недоступен.</p>
        <Button size="sm" variant="secondary" onPress={() => router.push(fallbackBackHref)}>
          К каталогу
        </Button>
      </div>
    );
  }

  if (!resolved) {
    return (
      <div className="flex h-dvh items-center justify-center" data-fullscreen-detail="">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  if (resolved.kind === 'excalidraw') {
    return (
      <FileGroupExcalidrawEditor
        backHref={resolved.backHref}
        fileId={fileId}
        groupId={groupId}
        initialGroupMeta={resolved.groupMeta}
      />
    );
  }

  return (
    <FileGroupOfficeEditor
      backHref={resolved.backHref}
      fileId={fileId}
      groupId={groupId}
      initialGroupMeta={resolved.groupMeta}
    />
  );
}

function FileGroupOfficeEditor({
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
  const [session, setSession] = useState<FileGroupEditorOpen | null>(null);
  const [failed, setFailed] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const editorRef = useRef<DocsEditor | null>(null);
  const sessionRef = useRef<FileGroupEditorOpen | null>(null);
  const refreshingRef = useRef(false);
  const unsentRef = useRef(false);
  const dirtyRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const editModeRef = useRef(false);

  const goBack = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  const { leaveWithAccessNotice } = useFileGroupEditorGuard({
    groupId,
    fileId,
    backHref,
    initialGroupMeta,
    getFileTitle: () => sessionRef.current?.config.document.title,
    isEditing: () => editModeRef.current,
    isDirty: () => dirtyRef.current,
    allowLeaveRef,
    destroyEditor: () => {
      editorRef.current?.destroyEditor();
      editorRef.current = null;
    },
  });

  useEffect(() => {
    editModeRef.current = session?.mode === 'edit';
  }, [session]);

  useEffect(() => {
    let cancelled = false;
    setDirty(false);
    dirtyRef.current = false;
    void (async () => {
      try {
        const opened = await dispatch(openFileGroupEditorThunk(groupId, fileId));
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
  }, [dispatch, fileId, groupId]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    void (async () => {
      try {
        await loadExternalScript(
          '/onlyoffice/web-apps/apps/api/documents/api.js',
          () => Boolean(window.DocsAPI),
          'docsapi',
        );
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
                setDirty(true);
              }
            },
            onRequestRefreshFile: () => {
              if (refreshingRef.current) return;
              refreshingRef.current = true;
              void dispatch(openFileGroupEditorThunk(groupId, fileId, true))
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
  }, [dispatch, fileId, groupId, session]);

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
      const saved = await dispatch(saveFileGroupEditorThunk(groupId, fileId, current));
      let acked = saved.saveAck;
      const started = Date.now();
      while (!acked && Date.now() - started < 20_000) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        acked = (await dispatch(fetchFileGroupEditorStatusThunk(groupId, fileId, saved.saveId)))
          .saveAck;
      }
      if (!acked) {
        toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
        return;
      }
      dirtyRef.current = false;
      setDirty(false);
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
  }, [backHref, dispatch, fileId, goBack, groupId, leaveWithAccessNotice]);

  if (failed) {
    return (
      <div className="space-y-3 p-4">
        <p className="text-sm">Редактор недоступен.</p>
        <Button size="sm" variant="secondary" onPress={goBack}>
          К каталогу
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
          <Button
            className={!dirty ? 'text-muted' : undefined}
            size="sm"
            variant={dirty ? 'primary' : 'tertiary'}
            isDisabled={!dirty || closing}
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
      <div id="file-group-editor" className="min-h-0 w-full flex-1" />
    </div>
  );
}
