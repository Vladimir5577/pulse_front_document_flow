'use client';

import { ArrowDownToLine, Check, File as FileIcon, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner, TextArea, TextField } from '@heroui/react';
import { useState } from 'react';

import { formatFileSize } from '@/lib/utils';
import type { DocumentCommentDto } from '@/types/features/documentsFlow';
import {
  downloadDocumentCommentFile,
  formatDocumentCommentDate,
  isDocumentCommentEdited,
} from '@/features/DocumentsFlow/documentCommentUtils';

type DocumentCommentItemProps = {
  comment: DocumentCommentDto;
  documentId: number;
  isOwn: boolean;
  onUpdate: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
};

function getAuthorInitials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  const initials = `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  return initials || '?';
}

export function DocumentCommentItem({
  comment,
  documentId,
  isOwn,
  onUpdate,
  onDelete,
}: DocumentCommentItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [isBusy, setIsBusy] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<number | null>(null);

  const authorName = comment.author?.fullName ?? 'Пользователь';
  const canManage = comment.canEdit ?? comment.canDelete ?? isOwn;

  const handleSave = async () => {
    const trimmed = draft.trim();
    if (!trimmed && comment.files.length === 0) return;
    if (trimmed === comment.body) {
      setIsEditing(false);
      return;
    }

    setIsBusy(true);
    try {
      await onUpdate(comment.id, trimmed);
      setIsEditing(false);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Удалить комментарий?')) return;

    setIsBusy(true);
    try {
      await onDelete(comment.id);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async (fileId: number) => {
    const file = comment.files.find((item) => item.id === fileId);
    if (!file) return;

    setDownloadingFileId(fileId);
    try {
      await downloadDocumentCommentFile(documentId, file);
    } finally {
      setDownloadingFileId(null);
    }
  };

  return (
    <article className="border-border rounded-xl border p-3">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            aria-hidden
            className="bg-accent/15 text-accent flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          >
            {getAuthorInitials(authorName)}
          </div>
          <div className="min-w-0">
            <p className="text-foreground truncate text-sm font-medium">{authorName}</p>
            <p className="text-muted text-xs">
              {formatDocumentCommentDate(comment.createdAt)}
              {isDocumentCommentEdited(comment) ? <span className="ms-1 italic">(изменён)</span> : null}
            </p>
          </div>
        </div>

        {canManage ? (
          <div className="flex items-center gap-1">
            {isEditing ? (
              <Button
                isIconOnly
                aria-label="Сохранить"
                isDisabled={isBusy}
                size="sm"
                variant="ghost"
                onPress={() => void handleSave()}
              >
                <Check className="size-3.5" />
              </Button>
            ) : (
              <Button
                isIconOnly
                aria-label="Редактировать"
                isDisabled={isBusy}
                size="sm"
                variant="ghost"
                onPress={() => {
                  setDraft(comment.body);
                  setIsEditing(true);
                }}
              >
                <Pencil className="size-3.5" />
              </Button>
            )}
            <Button
              isIconOnly
              aria-label="Удалить"
              isDisabled={isBusy}
              size="sm"
              variant="ghost"
              onPress={() => void handleDelete()}
            >
              <TrashBin className="size-3.5" />
            </Button>
          </div>
        ) : null}
      </div>

      {isEditing ? (
        <TextField className="w-full" name={`edit-document-comment-${comment.id}`}>
          <TextArea
            autoFocus
            className="min-h-[72px] w-full"
            disabled={isBusy}
            rows={3}
            value={draft}
            variant="secondary"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSave();
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                setDraft(comment.body);
                setIsEditing(false);
              }
            }}
          />
        </TextField>
      ) : comment.body ? (
        <p className="text-foreground text-sm leading-relaxed break-words whitespace-pre-wrap">
          {comment.body}
        </p>
      ) : null}

      {comment.files.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1">
          {comment.files.map((file) => {
            const isDownloading = downloadingFileId === file.id;

            return (
              <li key={file.id}>
                <Button
                  className="h-auto min-h-8 w-full justify-start gap-2 px-2 py-1"
                  isDisabled={isBusy || isDownloading}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleDownload(file.id)}
                >
                  {isDownloading ? (
                    <Spinner size="sm" color="accent" />
                  ) : (
                    <FileIcon className="text-muted size-3.5 shrink-0" />
                  )}
                  <span className="min-w-0 truncate text-left text-sm">{file.filename}</span>
                  {file.size != null ? (
                    <span className="text-muted ms-auto shrink-0 text-xs">
                      {formatFileSize(file.size)}
                    </span>
                  ) : null}
                  <ArrowDownToLine className="text-muted size-3 shrink-0" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </article>
  );
}
