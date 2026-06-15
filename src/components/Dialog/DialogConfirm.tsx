'use client';

import { Button, Modal } from '@heroui/react';
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MODAL_CLOSE_MS, type ConfirmOptions } from './types';

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

export function DialogConfirmProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);
  const closingRef = useRef(false);

  const dismiss = useCallback((result: boolean) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsOpen(false);

    window.setTimeout(() => {
      resolveRef.current?.(result);
      resolveRef.current = null;
      setContent(null);
      closingRef.current = false;
    }, MODAL_CLOSE_MS);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolveRef.current = resolve;
        closingRef.current = false;
        setContent(options);
        setIsOpen(true);
      }),
    [],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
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
                  content?.danger ? '!bg-danger !text-white hover:!bg-danger/90' : undefined
                }
                onPress={() => dismiss(true)}
              >
                {content?.confirmLabel ?? 'Подтвердить'}
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) throw new Error('useConfirm must be used within DialogProvider');
  return context;
}
