'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Label } from '@heroui/react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { toast } from '@/components/Toast';
import { formatFileSize } from '@/lib/utils';

/** Лимит скана по контракту: pdf/jpeg/png, до 20 МБ. */
export const MAX_SCAN_FILE_SIZE_BYTES = 20 * 1024 * 1024;

const ALLOWED_SCAN_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const ALLOWED_SCAN_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);

export function isAllowedScanFile(file: File): boolean {
  if (ALLOWED_SCAN_TYPES.has(file.type)) {
    return true;
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

  return ALLOWED_SCAN_EXTENSIONS.has(extension);
}

type DocumentScansPickerProps = {
  files: File[];
  disabled?: boolean;
  onChange: (files: File[]) => void;
};

/** Выбор сканов в мастере создания; загрузка идёт после создания черновика. */
export function DocumentScansPicker({
  files,
  disabled = false,
  onChange,
}: DocumentScansPickerProps) {
  const handleAdd = (newFiles: File[]) => {
    const wrongType = newFiles.filter((file) => !isAllowedScanFile(file));
    if (wrongType.length > 0) {
      toast.error('Неподходящий формат файла', {
        description: 'Сканы принимаются только в форматах PDF, JPEG и PNG.',
      });
      return;
    }

    const oversized = newFiles.filter((file) => file.size > MAX_SCAN_FILE_SIZE_BYTES);
    if (oversized.length > 0) {
      const names = oversized.map((file) => `«${file.name}»`).join(', ');
      toast.error('Файл слишком большой', {
        description: `${names} больше 20 МБ. Загрузка отменена.`,
      });
      return;
    }

    onChange([...files, ...newFiles]);
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Label>Сканы документа</Label>

      {files.length > 0 ? (
        <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
            >
              <span className="text-foreground min-w-0 truncate text-sm">
                {file.name}
                <span className="text-muted text-xs"> ({formatFileSize(file.size)})</span>
              </span>
              <Button
                isIconOnly
                aria-label={`Убрать файл ${file.name}`}
                isDisabled={disabled}
                size="sm"
                variant="ghost"
                onPress={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}
              >
                <Xmark className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <AttachmentAddZone disabled={disabled} onAttachmentAdd={handleAdd} />

      <p className="text-muted text-xs">
        PDF, JPEG или PNG, до 20 МБ. Файлы загрузятся сразу после создания черновика.
      </p>
    </div>
  );
}
