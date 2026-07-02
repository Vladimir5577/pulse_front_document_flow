'use client';

import { Spinner } from '@heroui/react';
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  useRef,
  useState,
  type DragEvent,
  type ReactElement,
  type ReactNode,
} from 'react';

type AttachmentAddZoneProps = {
  disabled?: boolean;
  isUploading?: boolean;
  onAttachmentAdd: (files: File[]) => void | Promise<void>;
  /** `trigger` — только скрытый input и обёртка над children (кнопка и т.п.). */
  variant?: 'default' | 'trigger';
  children?: ReactNode;
};

export function AttachmentAddZone({
  disabled,
  isUploading = false,
  onAttachmentAdd,
  variant = 'default',
  children,
}: AttachmentAddZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList?.length || disabled) return;
    void onAttachmentAdd(Array.from(fileList));
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  if (variant === 'trigger') {
    const child = Children.only(children);
    const trigger =
      isValidElement(child) ?
        cloneElement(child as ReactElement<{ onPress?: () => void }>, {
          onPress: () => {
            if (!disabled) {
              inputRef.current?.click();
            }
          },
        }) : child;

    return (
      <>
        <input
          ref={inputRef}
          multiple
          accept="*/*"
          className="sr-only"
          disabled={disabled}
          id={inputId}
          type="file"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <span
          className="inline-flex"
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {trigger}
        </span>
      </>
    );
  }

  return (
    <>
      <input
        ref={inputRef}
        multiple
        className="sr-only"
        disabled={disabled}
        type="file"
        onChange={(event) => handleFiles(event.target.files)}
      />
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-busy={isUploading}
        aria-label={isUploading ? 'Загрузка вложений' : 'Загрузить вложения'}
        className={`border-accent text-foreground flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-6 text-center text-sm transition-colors ${
          isDragging ? 'border-accent bg-default/30' : ''
        } ${disabled ? 'border-muted/60 text-muted cursor-not-allowed' : ''}`}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        {isUploading ? (
          <Spinner color="accent" size="lg" />
        ) : (
          'Перетащите файлы сюда или нажмите для выбора'
        )}
      </div>
    </>
  );
}
