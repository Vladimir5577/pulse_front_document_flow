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
import { MODAL_CLOSE_MS, type AlertOptions } from './types';

const AlertContext = createContext<((options: AlertOptions) => Promise<void>) | null>(null);

export function DialogAlertProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<AlertOptions | null>(null);
  const resolveRef = useRef<(() => void) | null>(null);
  const closingRef = useRef(false);

  const dismiss = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsOpen(false);

    window.setTimeout(() => {
      resolveRef.current?.();
      resolveRef.current = null;
      setContent(null);
      closingRef.current = false;
    }, MODAL_CLOSE_MS);
  }, []);

  const alert = useCallback(
    (options: AlertOptions) =>
      new Promise<void>((resolve) => {
        resolveRef.current = resolve;
        closingRef.current = false;
        setContent(options);
        setIsOpen(true);
      }),
    [],
  );

  return (
    <AlertContext.Provider value={alert}>
      {children}

      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) dismiss();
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
              <Button type="button" variant="primary" onPress={dismiss}>
                {content?.confirmLabel ?? 'Понятно'}
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const context = useContext(AlertContext);
  if (!context) throw new Error('useAlert must be used within DialogProvider');
  return context;
}
