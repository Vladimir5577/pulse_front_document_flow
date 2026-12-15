'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Input, Label, Modal, TextArea, TextField } from '@heroui/react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { getAttachmentSourcePath } from '@/components/Attachments/utils';

import { MODAL_CLOSE_MS, type PromptFileResult, type PromptOptions } from './types';

type PromptFn = {
  (options: PromptOptions & { attachFile: true }): Promise<PromptFileResult | null>;
  (options: PromptOptions): Promise<string | null>;
};

const PromptContext = createContext<PromptFn | null>(null);

export function DialogPromptProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [content, setContent] = useState<PromptOptions | null>(null);
  const [value, setValue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const resolveRef = useRef<((result: never) => void) | null>(null);
  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const pendingDismissResolveRef = useRef<(() => void) | null>(null);
  const selectedOnOpenRef = useRef(false);
  const filesRef = useRef<File[]>([]);
  const contentRef = useRef<PromptOptions | null>(null);
  const formId = useId();
  useEffect(() => {
    filesRef.current = files;
    contentRef.current = content;
  }, [files, content]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const dismiss = useCallback((text: string | null) => {
    if (closingRef.current) return;
    closingRef.current = true;
    setIsOpen(false);

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    const pendingResolve = resolveRef.current;
    const pendingFiles = filesRef.current;
    const pendingContent = contentRef.current;
    resolveRef.current = null;

    const finalizePrevious = () => {
      pendingDismissResolveRef.current = null;
      if (text === null) {
        pendingResolve?.(null as never);
      } else if (pendingContent?.attachFile) {
        pendingResolve?.({ value: text, files: pendingFiles } as never);
      } else {
        pendingResolve?.(text as never);
      }
    };
    pendingDismissResolveRef.current = finalizePrevious;

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      finalizePrevious();
      setContent(null);
      setValue('');
      setFiles([]);
      closingRef.current = false;
    }, MODAL_CLOSE_MS);
  }, []);

  const prompt = useCallback((options: PromptOptions) => {
    return new Promise((resolve) => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
        pendingDismissResolveRef.current?.();
      }
      resolveRef.current = resolve as (result: never) => void;
      closingRef.current = false;
      selectedOnOpenRef.current = false;
      setValue(options.defaultValue ?? '');
      setFiles([]);
      setContent(options);
      setIsOpen(true);
    });
  }, []) as PromptFn;

  const trimmedValue = value.trim();
  const fallbackTrimmed = content?.fallbackValue?.trim() ?? '';
  const submitValue = trimmedValue.length > 0 ? trimmedValue : fallbackTrimmed;
  const canSubmit = !content?.required || submitValue.length > 0;
  const isNativeRequired = Boolean(content?.required && !fallbackTrimmed);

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
          <Modal.Dialog className={content?.attachFile ? 'max-w-lg' : 'max-w-md'}>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{content?.title}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <form
                id={formId}
                noValidate
                className="flex flex-col gap-4 p-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (canSubmit) dismiss(submitValue);
                }}
              >
                <TextField isRequired={isNativeRequired} className="w-full">
                  {content?.label ? <Label>{content.label}</Label> : null}
                  {content?.multiline ? (
                    <TextArea
                      autoFocus
                      fullWidth
                      rows={4}
                      maxLength={255}
                      placeholder={content?.placeholder}
                      value={value}
                      onFocus={(event) => {
                        if (content?.selectOnOpen && !selectedOnOpenRef.current) {
                          selectedOnOpenRef.current = true;
                          const textarea = event.currentTarget;
                          window.requestAnimationFrame(() => textarea.select());
                        }
                      }}
                      onChange={(event) => setValue(event.target.value)}
                    />
                  ) : (
                    <Input
                      autoFocus
                      fullWidth
                      maxLength={255}
                      placeholder={content?.placeholder}
                      value={value}
                      onFocus={(event) => {
                        if (content?.selectOnOpen && !selectedOnOpenRef.current) {
                          selectedOnOpenRef.current = true;
                          const input = event.currentTarget;
                          window.requestAnimationFrame(() => input.select());
                        }
                      }}
                      onChange={(event) => setValue(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          if (canSubmit) dismiss(submitValue);
                        }
                      }}
                    />
                  )}
                </TextField>
                {content?.attachFile ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-muted text-xs">Файл (если требуется)</span>
                    {files.length > 0 ? (
                      <ul className="flex flex-col gap-1">
                        {files.map((file, index) => {
                          const sourcePath = getAttachmentSourcePath(file);
                          return (
                            <li
                              key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                              className="flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="text-foreground block truncate text-sm">{file.name}</span>
                                <span className="text-muted block truncate text-xs" title={sourcePath}>
                                  {sourcePath}
                                </span>
                              </div>
                              <Button
                                isIconOnly
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`Убрать файл ${file.name}`}
                                onPress={() =>
                                  setFiles((current) => current.filter((item) => item !== file))}
                              >
                                <Xmark className="size-3" />
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                    <AttachmentAddZone
                      variant="trigger"
                      onAttachmentAdd={(added) => setFiles((current) => [...current, ...added])}
                    >
                      <Button type="button" size="sm" variant="secondary">
                        Прикрепить файл
                      </Button>
                    </AttachmentAddZone>
                  </div>
                ) : null}
              </form>
            </Modal.Body>
            <div className="flex justify-end gap-2 px-1 py-4">
              <Button type="button" variant="secondary" onPress={() => dismiss(null)}>
                Отмена
              </Button>
              <Button
                type="button"
                variant="primary"
                isDisabled={!canSubmit}
                onPress={() => {
                  if (canSubmit) dismiss(submitValue);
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
