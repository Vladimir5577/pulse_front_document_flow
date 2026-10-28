'use client';

import { Paperclip, Xmark } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { formatFileSize } from '@/lib/utils';

type DraftFileChipsProps = {
  files: File[];
  disabled?: boolean;
  onRemove: (index: number) => void;
  /** Крестик не должен уводить фокус из textarea. */
  onChipMouseDown?: (event: React.MouseEvent) => void;
};

/** Файлы, которые ещё не ушли на сервер: черновик нового комментария или правки. */
export function DraftFileChips({ files, disabled = false, onRemove, onChipMouseDown }: DraftFileChipsProps) {
  if (files.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1">
      {files.map((file, index) => (
        <span
          key={`${file.name}-${file.size}-${index}`}
          className="bg-default text-muted inline-flex max-w-full items-center gap-1 rounded-md px-2 py-0.5 text-xs"
        >
          <Paperclip className="size-3 shrink-0" />
          <span className="min-w-0 truncate">{file.name}</span>
          <span className="shrink-0">· {formatFileSize(file.size)}</span>
          <Button
            isIconOnly
            aria-label={`Убрать файл ${file.name}`}
            className="h-4 w-4 min-w-4"
            isDisabled={disabled}
            size="sm"
            variant="ghost"
            onMouseDown={onChipMouseDown}
            onPress={() => onRemove(index)}
          >
            <Xmark className="size-3" />
          </Button>
        </span>
      ))}
    </div>
  );
}
