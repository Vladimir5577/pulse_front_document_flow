'use client';

import { Button, Modal } from '@heroui/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MODAL_CLOSE_MS, type ConfirmOptions } from './types';

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);
const DismissConfirmContext = createContext<(() => void) | null>(null);

export function DialogConfirmProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);
  const closingRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const flushPendingRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      flushPendingRef.current?.();
    };
  }, []);

  const dismiss = useCallback((result: boolean) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsOpen(false);

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    const pendingResolve = resolveRef.current;
    resolveRef.current = null;
    const flush = () => {
      flushPendingRef.current = null;
      pendingResolve?.(result);
    };
    flushPendingRef.current = flush;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      flush();
      setContent(null);
      closingRef.current = false;
    }, MODAL_CLOSE_MS);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        flushPendingRef.current?.();
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        closingRef.current = false;
        setContent(options);
        setIsOpen(true);
      }),
    [],
  );

  const dismissOpen = useCallback(() => {
    if (resolveRef.current) dismiss(false);
  }, [dismiss]);

  return (
    <ConfirmContext.Provider value={confirm}>
      <DismissConfirmContext.Provider value={dismissOpen}>
        {children}

        <Modal.Backdrop
          isOpen={isOpen}
          onOpenChange={(open) => {
            if (!open) dismiss(false);
          }}
        >
          <Modal.Container placement="center">
            <Modal.Dialog className="max-w-md">
              <Modal.Header>
                <Modal.Heading>{content?.title}</Modal.Heading>
              </Modal.Header>
              {content?.message ? (
                <Modal.Body>
                  <p className="text-muted text-sm">{content.message}</p>
                </Modal.Body>
              ) : null}
              <div className="flex justify-end gap-2 px-1 py-4">
                <Button type="button" variant="secondary" onPress={() => dismiss(false)}>
                  {content?.cancelLabel ?? 'Отмена'}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  className={
                    content?.danger ? '!bg-danger !text-danger-foreground hover:!bg-danger/90' : undefined
                  }
                  onPress={() => dismiss(true)}
                >
                  {content?.confirmLabel ?? 'Подтвердить'}
                </Button>
              </div>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </DismissConfirmContext.Provider>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within DialogProvider');
  return context;
}

export function useDismissConfirm() {
  const context = useContext(DismissConfirmContext);
  if (!context) throw new Error('useDismissConfirm must be used within DialogProvider');
  return context;
}
