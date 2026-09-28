'use client';

import { Button, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import {
  fetchPurchaseFileEditorStatus,
  openPurchaseFileEditor,
  passPurchaseContractReview,
  savePurchaseFileEditor,
} from '@/redux/purchases/purchasesThunk';
import type { PurchaseFileEditorOpen } from '@/types/features/purchases';

/**
 * Цвета правок отделов — те же, что красит плагин подсветки в OnlyOffice
 * (symfony_documents_flow/docker_env/onlyoffice/plugins/dept-highlighter/code.js).
 */
const DEPARTMENT_COLORS = [
  { label: 'Закупки', color: '#C9E7CA' },
  { label: 'Бухгалтерия', color: '#B8EAE6' },
  { label: 'Юристы', color: '#E0D2F2' },
  { label: 'Зам', color: '#FFF1A6' },
  { label: 'Директор', color: '#F9C6C6' },
];

/**
 * Тишина после моей последней правки, которой хватает, чтобы плагин докрасил её
 * (onParagraphText ~1 с + пауза в наборе 2 с) и покраска ушла на сервер.
 */
const QUIET_BEFORE_LEAVE_MS = 3500;
const SETTLE_TIMEOUT_MS = 10_000;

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
  const [closing, setClosing] = useState(false);
  const editorRef = useRef<DocsEditor | null>(null);
  // Мои правки ещё не ушли на сервер (onDocumentStateChange) и когда была последняя.
  const unsentRef = useRef(false);
  const lastChangeAtRef = useRef(0);
  const backHref = `/purchases?purchase=${purchaseId}`;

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
        // Конфиг собран сервером целиком (он же его подписывает) — браузер только
        // добавляет обработчики: events в подпись не входят.
        editorRef.current = new window.DocsAPI.DocEditor('purchase-file-editor', {
          ...session.config,
          events: {
            onDocumentStateChange: (event: { data: boolean }) => {
              unsentRef.current = event.data;
              if (event.data) {
                lastChangeAtRef.current = Date.now();
              }
            },
            // Сессия закрылась и файл ушёл в новую редакцию — открыть её заново.
            onOutdatedVersion: () => window.location.reload(),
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
  }, [session]);

  /**
   * Дождаться, пока мои правки и их покраска уйдут на сервер. Без этого закрытие
   * сразу после набора сносит редактор вместе с неотправленными правками, а
   * «Сохранить» фиксирует документ без них.
   */
  const settle = useCallback(async () => {
    const deadline = Date.now() + SETTLE_TIMEOUT_MS;
    while (
      Date.now() < deadline
      && (unsentRef.current || Date.now() - lastChangeAtRef.current < QUIET_BEFORE_LEAVE_MS)
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
    }
  }, []);

  // Документ общий: закрытие просто выводит из сессии. Правки уже у остальных и
  // лягут в файл, когда выйдет последний, — отменять их за всех нельзя.
  const handleClose = useCallback(async () => {
    setClosing(true);
    await settle();
    editorRef.current?.destroyEditor();
    editorRef.current = null;
    goBack();
  }, [goBack, settle]);

  const storeDocument = useCallback(async (): Promise<boolean> => {
    if (!session) {
      return false;
    }
    await settle();
    const saved = await dispatch(savePurchaseFileEditor(purchaseId, fileId, session));
    if (saved.saveAck) {
      return true;
    }
    const started = Date.now();
    while (Date.now() - started < 20_000) {
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      const status = await dispatch(fetchPurchaseFileEditorStatus(purchaseId, fileId, saved.saveId));
      if (status.saveAck) {
        return true;
      }
    }
    toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
    return false;
  }, [dispatch, fileId, purchaseId, session, settle]);

  const leaveEditor = useCallback(() => {
    editorRef.current?.destroyEditor();
    editorRef.current = null;
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      if (await storeDocument()) {
        leaveEditor();
        goBack();
      }
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [goBack, leaveEditor, storeDocument]);

  const handleReviewPassed = useCallback(async () => {
    if (session?.taskId == null) {
      return;
    }
    setSaving(true);
    try {
      if (!(await storeDocument())) {
        return;
      }
      await dispatch(passPurchaseContractReview(purchaseId, session.taskId));
      leaveEditor();
      router.push(`/purchases?purchase=${purchaseId}&decision=1`);
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, leaveEditor, purchaseId, router, session?.taskId, storeDocument]);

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
      <div className="bg-background flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2">
        <span className="min-w-0 truncate text-sm">{session.config.document.title}</span>
        {session.mode === 'view' ? (
          <span className="text-muted shrink-0 text-xs">Просмотр</span>
        ) : null}
        <span className="text-muted flex shrink-0 items-center gap-2 text-xs" aria-label="Цвета правок по отделам">
          {DEPARTMENT_COLORS.map(({ label, color }) => (
            <span key={label} className="flex items-center gap-1">
              <span className="inline-block h-3 w-4 rounded-sm" style={{ backgroundColor: color }} aria-hidden />
              {label}
            </span>
          ))}
        </span>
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
            variant={session.contractReview ? 'secondary' : 'primary'}
            isDisabled={closing}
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
        {session.contractReview ? (
          <Button
            size="sm"
            variant="primary"
            isDisabled={closing}
            isPending={saving}
            onPress={() => void handleReviewPassed()}
          >
            {({ isPending }) => (
              <>
                {isPending ? <Spinner color="current" size="sm" /> : null}
                {session.contractReview === 'ACCEPT' ? 'Утвердить рецензии' : 'Рецензия пройдена'}
              </>
            )}
          </Button>
        ) : null}
      </div>
      <div id="purchase-file-editor" className="min-h-0 flex-1" />
    </div>
  );
}
