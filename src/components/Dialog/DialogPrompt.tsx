'use client';

import { Button, Input, Label, Modal, TextField } from '@heroui/react';
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MODAL_CLOSE_MS, type PromptOptions } from './types';

const PromptContext = createContext<((options: PromptOptions) => Promise<string | null>) | null>(
  null,
);

export function DialogPromptProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<PromptOptions | null>(null);
  const [value, setValue] = useState('');
  const resolveRef = useRef<((result: string | null) => void) | null>(null);
  const closingRef = useRef(false);
  const formId = useId();

  const dismiss = useCallback((result: string | null) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsOpen(false);

    window.setTimeout(() => {
      resolveRef.current?.(result);
      resolveRef.current = null;
      setContent(null);
      setValue('');
      closingRef.current = false;
    }, MODAL_CLOSE_MS);
  }, []);

  const prompt = useCallback(
    (options: PromptOptions) =>
      new Promise<string | null>((resolve) => {
        resolveRef.current = resolve;
        closingRef.current = false;
        setValue(options.defaultValue ?? '');
        setContent(options);
        setIsOpen(true);
      }),
    [],
  );

  const trimmedValue = value.trim();
  const canSubmit = !content?.required || trimmedValue.length > 0;

  return (
    <PromptContext.Provider value={prompt}>
      {children}

      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) dismiss(null);
        }}
      >
        <Modal.Container placement="center">
          <Modal.Dialog className="max-w-md">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{content?.title}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <form
                id={formId}
                className="flex flex-col gap-4 p-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canSubmit) dismiss(trimmedValue);
                }}
              >
                <TextField isRequired={content?.required} className="w-full">
                  {content?.label ? <Label>{content.label}</Label> : null}
                  <Input
                    autoFocus
                    fullWidth
                    maxLength={255}
                    placeholder={content?.placeholder}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        if (canSubmit) dismiss(trimmedValue);
                      }
                    }}
                  />
                </TextField>
              </form>
            </Modal.Body>
            <div className="flex justify-end gap-2 px-1 py-4">
              <Button type="button" variant="secondary" onPress={() => dismiss(null)}>
                Отмена
              </Button>
              <Button
                type="submit"
                form={formId}
                variant="primary"
                isDisabled={!canSubmit}
                onPress={() => {
                  if (canSubmit) dismiss(trimmedValue);
                }}
              >
                {content?.confirmLabel ?? 'OK'}
              </Button>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </PromptContext.Provider>
  );
}

export function usePrompt() {
  const context = useContext(PromptContext);
  if (!context) throw new Error('usePrompt must be used within DialogProvider');
  return context;
}
