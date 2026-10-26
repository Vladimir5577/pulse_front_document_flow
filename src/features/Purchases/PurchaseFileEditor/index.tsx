'use client';

import { Button, Skeleton, Spinner } from '@heroui/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { useAppDispatch } from '@/redux/hooks';
import {
  fetchPurchaseFileEditorStatus,
  heartbeatPurchaseFileEditor,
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
 * (onParagraphText ~1 с + пауза в наборе 2 с) перед записью по кнопке.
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
  const [savingStopped, setSavingStopped] = useState(false);
  const savingStoppedRef = useRef(false);
  const editorRef = useRef<DocsEditor | null>(null);
  // Мои правки ещё не ушли на сервер (onDocumentStateChange) и когда была последняя.
  const unsentRef = useRef(false);
  const lastChangeAtRef = useRef(0);
  // Сессия OnlyOffice сама гасит onDocumentStateChange. Для ухода со страницы
  // «не сохранено» — пока не нажали нашу кнопку записи.
  const dirtyRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const editModeRef = useRef(false);
  const backHref = `/purchases?purchase=${purchaseId}`;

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
              if (event.data && session.mode === 'edit') {
                lastChangeAtRef.current = Date.now();
                dirtyRef.current = true;
                allowLeaveRef.current = false;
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

  useEffect(() => {
    if (!session || failed || closing) {
      return;
    }
    let cancelled = false;
    let inFlight = false;
    let failures = 0;
    let errorToast: string | number | undefined;

    const heartbeat = async () => {
      if (cancelled || inFlight || savingStoppedRef.current || !editorRef.current) {
        return;
      }
      inFlight = true;
      try {
        await dispatch(heartbeatPurchaseFileEditor(purchaseId, fileId, session));
        failures = 0;
      } catch (error) {
        if (cancelled || !editorRef.current) {
          return;
        }
        failures += 1;
        const forbidden = typeof error === 'object' && error !== null && 'status' in error && error.status === 403;
        if (forbidden || failures >= 2) {
          savingStoppedRef.current = true;
          setSavingStopped(true);
          stopHeartbeat();
          errorToast = toast.error('Сохранение остановлено', {
            description: 'Не удалось продлить сессию редактора. Откройте файл заново.',
            duration: Infinity,
          });
        }
      } finally {
        inFlight = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void heartbeat();
      }
    };
    const timer = window.setInterval(() => void heartbeat(), 60_000);
    const stopHeartbeat = () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      stopHeartbeat();
      if (errorToast !== undefined) {
        toast.dismiss(errorToast);
      }
    };
  }, [closing, dispatch, failed, fileId, purchaseId, session]);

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

  /**
   * Дождаться, пока мои правки и их покраска дойдут до Document Server.
   * Иначе «Сохранить» фиксирует документ без них.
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

  // Закрытие из сессии выводит и файл не пишет. Запись — только storeDocument.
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

  const storeDocument = useCallback(async (acceptRevisions = false): Promise<boolean> => {
    if (!session || savingStoppedRef.current) {
      return false;
    }
    await settle();
    if (savingStoppedRef.current) {
      return false;
    }
    const saved = await dispatch(savePurchaseFileEditor(purchaseId, fileId, session, acceptRevisions));
    if (saved.saveAck) {
      return !savingStoppedRef.current;
    }
    const started = Date.now();
    while (Date.now() - started < 20_000) {
      await new Promise((resolve) => window.setTimeout(resolve, 400));
      const status = await dispatch(fetchPurchaseFileEditorStatus(purchaseId, fileId, saved.saveId));
      if (status.saveAck) {
        return !savingStoppedRef.current;
      }
    }
    toast.error('Файл не сохранился', { description: 'Редактор не подтвердил запись. Попробуйте ещё раз.' });
    return false;
  }, [dispatch, fileId, purchaseId, session, settle]);

  const leaveEditor = useCallback(() => {
    setClosing(true);
    editorRef.current?.destroyEditor();
    editorRef.current = null;
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      if (await storeDocument()) {
        dirtyRef.current = false;
        allowLeaveRef.current = true;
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
      if (!(await storeDocument(session.contractReview === 'ACCEPT'))) {
        return;
      }
      dirtyRef.current = false;
      allowLeaveRef.current = true;
      await dispatch(passPurchaseContractReview(purchaseId, session.taskId, fileId));
      leaveEditor();
      router.push(`/purchases?purchase=${purchaseId}&decision=1`);
    } catch {
      // apiFetch показывает toast
    } finally {
      setSaving(false);
    }
  }, [dispatch, fileId, leaveEditor, purchaseId, router, session, storeDocument]);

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
      <div className="flex h-[calc(100dvh-4rem)] flex-col" aria-busy="true">
        <div aria-hidden="true" className="flex shrink-0 items-center gap-3 border-b px-4 py-2">
          <Skeleton animationType="pulse" className="h-4 w-56 max-w-full rounded" />
          <Skeleton animationType="pulse" className="ml-auto h-8 w-28 rounded-xl" />
        </div>
        <Skeleton animationType="pulse" aria-hidden="true" className="min-h-0 flex-1 rounded-none" />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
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
            isDisabled={closing || savingStopped}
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
            isDisabled={closing || savingStopped}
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
