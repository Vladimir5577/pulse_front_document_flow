'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { usePrompt } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import {
  checkOutgoingDocumentFileName,
  renameOutgoingDocumentAttachment,
} from '@/features/DocumentsFlow/documentAttachmentUtils';
import { useAppDispatch } from '@/redux/hooks';
import { publishDraftOutgoingDocument } from '@/redux/documentsFlow/documentsFlowThunk';
import {
  fetchDocumentFileEditorStatus,
  openDocumentFileEditor,
  saveDocumentFileEditor,
} from '@/redux/documentsFlow/documentsFlowThunkAttachments';
import {
  fetchDocumentCommentFileEditorStatus,
  openDocumentCommentFileEditor,
  saveDocumentCommentFileEditor,
} from '@/redux/documentsFlow/documentsFlowThunkComments';
import type { DocumentFileEditorOpen } from '@/types/features/documentsFlow';
import type { DocsEditor } from '@/types/global';

interface DocumentFileEditorProps {
  documentId: number;
  fileId: number;
  /** Вложение в обсуждении. Без пропа — файл исходящего документа. */
  commentDirection?: 'incoming' | 'outgoing';
}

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

export function DocumentFileEditor({
  documentId,
  fileId,
  commentDirection,
}: DocumentFileEditorProps) {
  const dispatch = useAppDispatch();
  const promptDialog = usePrompt();
  const router = useRouter();
  const isComment = commentDirection !== undefined;
  const publishOnSave = useSearchParams().get('send') === '1' && !isComment;
  const [session, setSession] = useState<DocumentFileEditorOpen | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const editorRef = useRef<DocsEditor | null>(null);
  const sessionRef = useRef<DocumentFileEditorOpen | null>(null);
  const refreshingRef = useRef(false);
  const unsentRef = useRef(false);
  const dirtyRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const editModeRef = useRef(false);
  const documentIdRef = useRef(documentId);
  const fileIdRef = useRef(fileId);
  const isCommentRef = useRef(isComment);
  useEffect(() => {
    documentIdRef.current = documentId;
    fileIdRef.current = fileId;
    isCommentRef.current = isComment;
  }, [documentId, fileId, isComment]);
  const backHref = isComment
    ? `/${commentDirection === 'incoming' ? 'document-in' : 'document-out'}?doc=${documentId}`
    : `/document-out?doc=${documentId}`;

  useEffect(() => {
    editModeRef.current = session?.mode === 'edit';
  }, [session]);

  const goBack = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const open = isComment ? openDocumentCommentFileEditor : openDocumentFileEditor;
        const opened = await dispatch(open(documentId, fileId));
        if (!cancelled) {
          sessionRef.current = opened;
          setSession(opened);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dispatch, documentId, fileId, isComment]);

  useEffect(() => {
    if (!session) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await loadDocsApi('/onlyoffice/web-apps/apps/api/documents/api.js');
        if (cancelled || !window.DocsAPI) {
          return;
        }
        editorRef.current?.destroyEditor();
        editorRef.current = new window.DocsAPI.DocEditor('document-file-editor', {
          ...session.config,
          events: {
            onDocumentStateChange: (event: { data: boolean }) => {
              unsentRef.current = event.data;
              if (event.data && session.mode === 'edit') {
                dirtyRef.current = true;
                allowLeaveRef.current = false;
              }
            },
            // Вместо диалога «Версия изменилась»: сервер отверг ключ, берём новый и подменяем файл.
            onRequestRefreshFile: () => {
              if (refreshingRef.current) {
                return;
              }
              refreshingRef.current = true;
              const open = isCommentRef.current ? openDocumentCommentFileEditor : openDocumentFileEditor;
              void dispatch(open(documentIdRef.current, fileIdRef.current, true))
                .then((opened) => {
                  if (cancelled || opened.config.document.key === sessionRef.current?.config.document.key) {
                    return;
                  }
                  sessionRef.current = opened;
                  editorRef.current?.refreshFile?.(opened.config);
                })
                .catch(() => {
                  if (!cancelled) {
                    window.location.reload();
                  }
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
  }, [session, dispatch]);

  useEffect(() => {
    const unsaved = () => editModeRef.current && dirtyRef.current && !allowLeaveRef.current;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsaved()) {
        return;
      }
      event.preventDefault();
      event.returnValue = '';
    };
    const onClick = (event: MouseEvent) => {
      if (!unsaved() || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) {
        return;
      }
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

  const settle = useCallback(async () => {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline && unsentRef.current) {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
    }
  }, []);

  const handleClose = useCallback(() => {
    if (editModeRef.current && dirtyRef.current && !window.confirm('Файл не сохранён. Уйти без сохранения?')) {
      return;
    }
    allowLeaveRef.current = true;
    setClosing(true);
    editorRef.current?.destroyEditor();
    editorRef.current = null;
    goBack();
  }, [goBack]);

  const handleSave = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) {
      return;
    }
    setSaving(true);
    try {
      if (!isComment) {
        let availability: { available: boolean; suggested: string } | null = null;
        try {
          availability = await checkOutgoingDocumentFileName(
            documentId,
            fileId,
            current.config.document.title,
          );
        } catch {
          // Проверка имени не должна блокировать сохранение.
        }
        if (availability && !availability.available) {
          const nextName = await promptDialog({
            title: 'Имя файла уже используется',
            label: `В документе уже есть файл «${current.config.document.title}». Измените имя или оставьте предложенное.`,
            defaultValue: availability.suggested,
            required: true,
            confirmLabel: 'Сохранить',
          });
          if (nextName == null) {
            return;
          }
          const renamed = await renameOutgoingDocumentAttachment(documentId, fileId, nextName);
          current.config.document.title = renamed.filename;
        }
      }
      await settle();
      const save = isComment ? saveDocumentCommentFileEditor : saveDocumentFileEditor;
      const statusOf = isComment ? fetchDocumentCommentFileEditorStatus : fetchDocumentFileEditorStatus;
      const saved = await dispatch(save(documentId, fileId, current));
      let acked = saved.saveAck;
      const started = Date.now();
      while (!acked && Date.now() - started < 20_000) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        const status = await dispatch(statusOf(documentId, fileId, saved.saveId));
        acked = status.saveAck;
      }
      if (!acked) {
        toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
        return;
      }
      if (publishOnSave) {
        await dispatch(publishDraftOutgoingDocument(documentId));
        toast.success('Документ создан и отправлен');
      }
      dirtyRef.current = false;
      allowLeaveRef.current = true;
      editorRef.current?.destroyEditor();
      editorRef.current = null;
      goBack();
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, documentId, fileId, goBack, isComment, promptDialog, publishOnSave, settle]);

  if (failed) {
    return (
      <div className="space-y-3 p-4">
        <p className="text-sm">Редактор недоступен.</p>
        <Button size="sm" variant="secondary" onPress={goBack}>
          К документу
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
            size="sm"
            variant="primary"
            isDisabled={closing}
            isPending={saving}
            onPress={() => void handleSave()}
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {publishOnSave ? 'Сохранить и отправить' : 'Сохранить'}
              </>
            )}
          </Button>
        ) : null}
      </div>
      <div id="document-file-editor" className="min-h-0 w-full flex-1" />
    </div>
  );
}
