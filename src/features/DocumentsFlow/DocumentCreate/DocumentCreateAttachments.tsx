'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Label } from '@heroui/react';
import { useCallback } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { toast } from '@/components/Toast';

import { getOversizedDocumentAttachmentFiles } from '../documentAttachmentLimits';

type DocumentCreateAttachmentsProps = {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
};

export function DocumentCreateAttachments({
  files,
  onChange,
  disabled,
}: DocumentCreateAttachmentsProps) {
  const handleAttachmentAdd = useCallback(
    async (newFiles: File[]) => {
      if (newFiles.length === 0) return;

      const oversizedFiles = getOversizedDocumentAttachmentFiles(newFiles);
      if (oversizedFiles.length > 0) {
        const names = oversizedFiles.map((file) => `«${file.name}»`).join(', ');
        toast.error('Файл слишком большой', {
          description:
            oversizedFiles.length === 1
              ? `${names} больше 10 МБ. Загрузка отменена.`
              : `${names} больше 10 МБ. Загрузка всех файлов отменена.`,
        });
        return;
      }

      onChange([...files, ...newFiles]);
    },
    [files, onChange],
  );

  const handleRemove = (index: number) => {
    onChange(files.filter((_, fileIndex) => fileIndex !== index));
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Label>Файлы документа</Label>

      {files.length > 0 ? (
        <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
            >
              <span className="text-foreground min-w-0 truncate text-sm">{file.name}</span>
              <Button
                isIconOnly
                aria-label={`Удалить файл ${file.name}`}
                isDisabled={disabled}
                size="sm"
                variant="ghost"
                onPress={() => handleRemove(index)}
              >
                <Xmark className="size-3" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <AttachmentAddZone
        disabled={disabled}
        onAttachmentAdd={handleAttachmentAdd}
      />

      <p className="text-muted text-xs">
        При ошибке валидации файлы нужно будет выбрать заново
      </p>
    </div>
  );
}
