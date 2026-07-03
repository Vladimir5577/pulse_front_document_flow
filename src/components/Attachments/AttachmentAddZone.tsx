'use client';

import { Spinner } from '@heroui/react';
import {
  Children,
  useCallback,
  useId,
  useRef,
  useState,
  type DragEvent,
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

  const openFilePicker = useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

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
          onClickCapture={(event) => {
            if (disabled) return;
            event.preventDefault();
            openFilePicker();
          }}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {Children.only(children)}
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
        onClick={openFilePicker}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openFilePicker();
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
