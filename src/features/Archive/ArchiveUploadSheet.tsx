'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, Input, Label, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { AttachmentAddZone } from '@/components/Attachments/AttachmentAddZone';
import { toast } from '@/components/Toast';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { formatFileSize } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { uploadArchiveDocument } from '@/redux/archive/archiveThunk';

import { ArchiveSelect } from './ArchiveSelect';
import { ArchiveTagPicker } from './ArchiveTagPicker';
import { ARCHIVE_MAX_FILE_SIZE_BYTES, ARCHIVE_UPLOAD_HINT } from './constants';

type ArchiveUploadSheetProps = {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Загрузка в архив. Несколько файлов получают одни тип, теги и дату; название
 * задаётся только для одного файла — иначе Paperless возьмёт его из имени файла.
 */
export function ArchiveUploadSheet({ isOpen, onOpenChange }: ArchiveUploadSheetProps) {
  const dispatch = useAppDispatch();
  const documentTypes = useAppSelector((state) => state.archive.documentTypes);

  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [documentTypeId, setDocumentTypeId] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [created, setCreated] = useState('');
  const [isSubmitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFiles([]);
    setTitle('');
    setDocumentTypeId('');
    setTagIds([]);
    setCreated('');
  }, [isOpen]);

  const addFiles = (added: File[]) => {
    const tooLarge = added.filter((file) => file.size > ARCHIVE_MAX_FILE_SIZE_BYTES);
    if (tooLarge.length > 0) {
      toast.error('Файл больше 50 МБ', { description: tooLarge.map((file) => file.name).join(', ') });
    }
    setFiles((prev) => [...prev, ...added.filter((file) => file.size <= ARCHIVE_MAX_FILE_SIZE_BYTES)]);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    let sent = 0;
    try {
      for (const file of files) {
        await dispatch(uploadArchiveDocument({
          file,
          title: files.length === 1 ? title : '',
          documentTypeId: documentTypeId ? Number(documentTypeId) : null,
          tagIds,
          created,
        }));
        sent += 1;
      }
      toast.success(sent === 1 ? 'Файл отправлен в архив' : `Файлов отправлено: ${sent}`, {
        description: 'Документ появится в списке после распознавания текста.',
      });
      onOpenChange(false);
    } catch {
      // apiFetch уже показал тост; отправленные до ошибки файлы остаются в обработке
      setFiles((prev) => prev.slice(sent));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <InventorySheet
      isOpen={isOpen}
      title="Загрузить в архив"
      hint={ARCHIVE_UPLOAD_HINT}
      submitLabel={files.length > 1 ? `Загрузить (${files.length})` : 'Загрузить'}
      canSubmit={files.length > 0}
      isSubmitting={isSubmitting}
      onOpenChange={onOpenChange}
      onSubmit={() => void handleSubmit()}
    >
      <div className="flex flex-col gap-4">
        <AttachmentAddZone disabled={isSubmitting} isUploading={isSubmitting} onAttachmentAdd={addFiles} />

        {files.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="bg-default flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm">
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="text-muted shrink-0 text-xs">{formatFileSize(file.size)}</span>
                <Button
                  isIconOnly
                  size="sm"
                  variant="ghost"
                  aria-label={`Убрать ${file.name}`}
                  isDisabled={isSubmitting}
                  onPress={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                >
                  <Xmark className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}

        {files.length <= 1 ? (
          <TextField className="w-full">
            <Label>Название</Label>
            <Input
              fullWidth
              value={title}
              placeholder="По умолчанию — имя файла"
              onChange={(event) => setTitle(event.target.value)}
            />
          </TextField>
        ) : null}

        <ArchiveSelect
          label="Тип документа"
          value={documentTypeId}
          emptyLabel="Не указан"
          options={documentTypes.map((type) => ({ value: String(type.id), label: type.name }))}
          onChange={setDocumentTypeId}
        />

        <TextField className="w-full">
          <Label>Дата документа</Label>
          <Input type="date" value={created} onChange={(event) => setCreated(event.target.value)} />
        </TextField>
        <p className="text-muted -mt-3 text-xs">Пусто — Paperless найдёт дату в тексте сам.</p>

        <ArchiveTagPicker value={tagIds} onChange={setTagIds} canCreate isDisabled={isSubmitting} />
      </div>
    </InventorySheet>
  );
}
