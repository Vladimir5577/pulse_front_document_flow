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

import { toast } from '@/components/Toast';

type AttachmentAddZoneProps = {
  disabled?: boolean;
  isUploading?: boolean;
  onAttachmentAdd: (files: File[]) => void | Promise<void>;
  /** `trigger` — только скрытый input и обёртка над children (кнопка и т.п.). */
  variant?: 'default' | 'trigger';
  /** Например `.doc,.docx`. И пикер, и перетаскивание пропускают только эти расширения. */
  accept?: string;
  children?: ReactNode;
};

function extensionsOf(accept: string | undefined): string[] {
  if (!accept || accept === '*/*') {
    return [];
  }
  return accept.split(',').map((part) => part.trim().toLowerCase()).filter((part) => part.startsWith('.'));
}

export function AttachmentAddZone({
  disabled,
  isUploading = false,
  onAttachmentAdd,
  variant = 'default',
  accept,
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
    const extensions = extensionsOf(accept);
    const files = Array.from(fileList);
    const accepted = extensions.length === 0
      ? files
      : files.filter((file) => extensions.some((ext) => file.name.toLowerCase().endsWith(ext)));
    if (accepted.length < files.length) {
      toast.error(`Допустимые расширения: ${extensions.join(', ')}`);
    }
    if (accepted.length > 0) {
      void onAttachmentAdd(accepted);
    }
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
          accept={accept ?? '*/*'}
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
          accept={accept}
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
