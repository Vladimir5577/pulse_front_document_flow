'use client';

import { ArrowDownToLine, Eye, TrashBin } from '@gravity-ui/icons';
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { DialogImagePreview } from '@/components/DialogImagePreview';
import { DialogPdfPreview } from '@/components/DialogPdfPreview';
import { toast } from '@/components/Toast';
import { InventorySheet } from '@/features/Inventory/components/InventorySheet';
import { downloadAuthedFile } from '@/lib/download';
import { formatDateTime } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  archiveFilePath,
  deleteArchiveDocument,
  updateArchiveDocument,
} from '@/redux/archive/archiveThunk';
import type { ArchiveDocument } from '@/types/features/archive';

import { ArchiveSelect } from './ArchiveSelect';
import { ArchiveTagPicker } from './ArchiveTagPicker';
import { formatArchiveUser } from './utils';

type ArchiveDocumentSheetProps = {
  document: ArchiveDocument | null;
  canEdit: boolean;
  canDelete: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Карточка документа: просмотр, скачивание оригинала, правка описания и тегов. */
export function ArchiveDocumentSheet({ document, canEdit, canDelete, onOpenChange }: ArchiveDocumentSheetProps) {
  const dispatch = useAppDispatch();
  const confirmDialog = useConfirm();
  const { groupId, documentTypes } = useAppSelector((state) => state.archive);

  const [title, setTitle] = useState('');
  const [documentTypeId, setDocumentTypeId] = useState('');
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [created, setCreated] = useState('');
  const [isSaving, setSaving] = useState(false);
  const [isDownloading, setDownloading] = useState(false);
  const [preview, setPreview] = useState<'pdf' | 'image' | null>(null);

  useEffect(() => {
    if (!document) return;
    setTitle(document.title);
    setDocumentTypeId(document.documentTypeId !== null ? String(document.documentTypeId) : '');
    setTagIds(document.tagIds);
    setCreated(document.created ?? '');
    setPreview(null);
  }, [document]);

  if (!document || groupId === null) return null;

  const fileName = document.originalFileName ?? `${document.title}`;
  const isImage = document.mimeType?.startsWith('image/') ?? false;
  const previewKind = document.hasPreview ? 'pdf' : isImage ? 'image' : null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await dispatch(updateArchiveDocument(document.id, {
        title: title.trim(),
        documentTypeId: documentTypeId ? Number(documentTypeId) : null,
        tagIds,
        ...(created ? { created } : {}),
      }));
      toast.success('Сохранено');
      onOpenChange(false);
    } catch {
      // apiFetch уже показал тост
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Удалить документ?',
      message: `«${document.title}» уйдёт в корзину архива и через 30 дней удалится насовсем.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    try {
      await dispatch(deleteArchiveDocument(document.id));
      toast.success('Документ удалён');
      onOpenChange(false);
    } catch {
      // apiFetch уже показал тост
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadAuthedFile(archiveFilePath(groupId, document.id, true), fileName);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <InventorySheet
        isOpen
        title={document.title}
        submitLabel="Сохранить"
        canSubmit={title.trim() !== ''}
        isSubmitting={isSaving}
        hint={`Добавлен ${formatDateTime(document.added)} · ${formatArchiveUser(document.uploadedBy)}`}
        onOpenChange={onOpenChange}
        onSubmit={canEdit ? () => void handleSave() : undefined}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {previewKind ? (
              <Button size="sm" variant="secondary" onPress={() => setPreview(previewKind)}>
                <Eye className="size-4" />
                Просмотр
              </Button>
            ) : null}
            <Button size="sm" variant="secondary" isDisabled={isDownloading} onPress={() => void handleDownload()}>
              {isDownloading ? <Spinner size="sm" color="current" /> : <ArrowDownToLine className="size-4" />}
              Скачать оригинал
            </Button>
            {canDelete ? (
              <Button size="sm" variant="danger-soft" onPress={() => void handleDelete()}>
                <TrashBin className="size-4" />
                Удалить
              </Button>
            ) : null}
          </div>

          <p className="text-muted text-xs">
            {fileName}
            {document.pageCount ? ` · страниц: ${document.pageCount}` : ''}
          </p>

          <TextField className="w-full" isDisabled={!canEdit}>
            <Label>Название</Label>
            <Input fullWidth value={title} onChange={(event) => setTitle(event.target.value)} />
          </TextField>

          <ArchiveSelect
            label="Тип документа"
            value={documentTypeId}
            emptyLabel="Не указан"
            isDisabled={!canEdit}
            options={documentTypes.map((type) => ({ value: String(type.id), label: type.name }))}
            onChange={setDocumentTypeId}
          />

          <TextField className="w-full" isDisabled={!canEdit}>
            <Label>Дата документа</Label>
            <Input type="date" value={created} onChange={(event) => setCreated(event.target.value)} />
          </TextField>

          <ArchiveTagPicker value={tagIds} onChange={setTagIds} canCreate={canEdit} isDisabled={!canEdit} />
        </div>
      </InventorySheet>

      {preview === 'pdf' ? (
        <DialogPdfPreview
          filename={fileName}
          isOpen
          url={archiveFilePath(groupId, document.id)}
          downloadUrl={archiveFilePath(groupId, document.id, true)}
          onOpenChange={(open) => !open && setPreview(null)}
        />
      ) : null}
      {preview === 'image' ? (
        <DialogImagePreview
          filename={fileName}
          isOpen
          url={archiveFilePath(groupId, document.id)}
          downloadUrl={archiveFilePath(groupId, document.id, true)}
          onOpenChange={(open) => !open && setPreview(null)}
        />
      ) : null}
    </>
  );
}
