'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import {
  discardPurchaseFileEditor,
  fetchPurchaseFileEditorStatus,
  openPurchaseFileEditor,
  savePurchaseFileEditor,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseFileEditorOpen } from '@/types/features/purchases';

interface PurchaseFileEditorProps {
  purchaseId: number;
  fileId: number;
}

interface DocsEditor {
  destroyEditor: () => void;
}

declare global {
  interface Window {
    DocsAPI?: {
      DocEditor: new (id: string, config: object) => DocsEditor;
    };
  }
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

export function PurchaseFileEditor({ purchaseId, fileId }: PurchaseFileEditorProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [session, setSession] = useState<PurchaseFileEditorOpen | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const editorRef = useRef<DocsEditor | null>(null);
  const backHref = `/purchases/${purchaseId}#purchase-files`;

  const goBack = useCallback(() => {
    router.push(backHref);
  }, [backHref, router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const opened = await dispatch(openPurchaseFileEditor(purchaseId, fileId));
        if (!cancelled) {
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
  }, [dispatch, fileId, purchaseId]);

  useEffect(() => {
    if (!session) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        await loadDocsApi(`${session.documentServerUrl}/web-apps/apps/api/documents/api.js`);
        if (cancelled || !window.DocsAPI) {
          return;
        }
        editorRef.current?.destroyEditor();
        editorRef.current = new window.DocsAPI.DocEditor('purchase-file-editor', {
          width: '100%',
          height: '100%',
          type: 'desktop',
          documentType: 'word',
          document: session.document,
          editorConfig: {
            lang: 'ru',
            mode: session.mode === 'view' ? 'view' : 'edit',
            callbackUrl: session.callbackUrl,
            autosave: false,
            user: { id: String(session.user.id), name: session.user.name },
            customization: { forcesave: session.mode === 'edit' },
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
    };
  }, [session]);

  const handleCancel = useCallback(async () => {
    if (!session) {
      return;
    }
    setCancelling(true);
    try {
      await dispatch(discardPurchaseFileEditor(purchaseId, fileId, session));
    } catch {
      // apiFetch показывает toast; на заявку всё равно уходим
    }
    editorRef.current?.destroyEditor();
    goBack();
  }, [dispatch, fileId, goBack, purchaseId, session]);

  const handleSave = useCallback(async () => {
    if (!session) {
      return;
    }
    setSaving(true);
    try {
      const saved = await dispatch(savePurchaseFileEditor(purchaseId, fileId, session));
      if (!saved.saveAck) {
        const started = Date.now();
        let ack = false;
        while (Date.now() - started < 20_000) {
          await new Promise((resolve) => window.setTimeout(resolve, 400));
          const status = await dispatch(fetchPurchaseFileEditorStatus(purchaseId, fileId, saved.saveId));
          if (status.saveAck) {
            ack = true;
            break;
          }
        }
        if (!ack) {
          toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
          return;
        }
      }
      editorRef.current?.destroyEditor();
      goBack();
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, fileId, goBack, purchaseId, session]);

  if (failed) {
    return (
      <div className="space-y-3 p-4">
        <p className="text-sm">Редактор недоступен.</p>
        <Button size="sm" variant="secondary" onPress={goBack}>К заявке</Button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4.5rem)] flex-col">
      <div className="bg-background flex shrink-0 items-center gap-2 border-b px-4 py-2">
        <span className="min-w-0 truncate text-sm">{session.document.title}</span>
        {session.mode === 'view' ? (
          <span className="text-muted shrink-0 text-xs">Просмотр</span>
        ) : null}
        <Button
          className="ml-auto"
          size="sm"
          variant="secondary"
          isDisabled={saving || cancelling}
          onPress={() => void handleCancel()}
        >
          {session.mode === 'view' ? 'Закрыть' : 'Отменить'}
        </Button>
        {session.mode === 'edit' ? (
          <Button size="sm" variant="primary" isDisabled={cancelling} isPending={saving} onPress={() => void handleSave()}>
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                Сохранить
              </>
            )}
          </Button>
        ) : null}
      </div>
      <div id="purchase-file-editor" className="min-h-0 flex-1" />
    </div>
  );
}
