'use client';

import { ArrowDownToLine, Check, File as FileIcon, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  downloadDocumentCommentFile,
  formatDocumentCommentDate,
  isDocumentCommentEdited,
} from '@/features/DocumentsFlow/documentCommentUtils';
import {
  commentButtonClassName,
  getAuthorColor,
} from '@/features/Projects/utils/commentsUtils';
import { formatFileSize } from '@/lib/utils';
import type { DocumentCommentDto } from '@/types/features/documentsFlow';

type DocumentChatBubbleProps = {
  comment: DocumentCommentDto;
  documentId: number;
  isOwn: boolean;
  onUpdate: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
};

export function DocumentChatBubble({
  comment,
  documentId,
  isOwn,
  onUpdate,
  onDelete,
}: DocumentChatBubbleProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [isBusy, setIsBusy] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<number | null>(null);

  const authorName = comment.author?.fullName ?? 'Пользователь';
  const canManage = Boolean(comment.canEdit ?? comment.canDelete ?? isOwn);
  const authorColor = getAuthorColor(authorName);
  const mixPercent = isOwn ? 18 : 10;

  useEffect(() => {
    if (!isEditing) setDraft(comment.body);
  }, [comment.body, isEditing]);

  useEffect(() => {
    if (!isEditing) return;
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea || textarea.disabled) return;
      textarea.focus();
      const len = textarea.value.length;
      textarea.setSelectionRange(len, len);
    });
  }, [isEditing]);

  const cancelEdit = useCallback(() => {
    setDraft(comment.body);
    setIsEditing(false);
  }, [comment.body]);

  const handleSave = useCallback(async () => {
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
  }, [comment.body, comment.files.length, comment.id, draft, onUpdate]);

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
    <div
      className={
        isEditing
          ? 'flex w-full'
          : `flex max-w-[92%] ${isOwn ? 'ms-auto justify-end' : 'me-auto justify-start'}`
      }
    >
      <div
        ref={containerRef}
        className={`min-w-0 rounded-xl border-s-2 px-3 py-2${isEditing ? ' w-full' : ''}`}
        style={{
          borderLeftColor: authorColor,
          borderRightColor: isOwn ? authorColor : 'transparent',
          backgroundColor: `color-mix(in srgb, ${authorColor} ${mixPercent}%, transparent)`,
        }}
      >
        <span className="mb-1 block text-xs font-semibold" style={{ color: authorColor }}>
          {authorName}
        </span>

        {isEditing ? (
          <TextField className="w-full" name={`edit-document-chat-${comment.id}`}>
            <TextArea
              ref={textareaRef}
              aria-label="Редактировать комментарий"
              className="box-border min-h-[72px] w-full max-w-full"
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
                  cancelEdit();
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
          <ul className="mt-2 flex flex-col gap-1">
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

        <div className="text-muted mt-1.5 flex flex-wrap items-center gap-1 text-xs">
          <span>
            {formatDocumentCommentDate(comment.createdAt)}
            {isDocumentCommentEdited(comment) ? (
              <span className="ms-1 italic">(ред.)</span>
            ) : null}
          </span>

          {canManage ? (
            <span
              className={`ms-1 inline-flex h-8 shrink-0 items-center justify-end gap-0.5${isEditing ? ' ml-auto' : ''}`}
            >
              {isEditing ? (
                <Button
                  isIconOnly
                  aria-label="Сохранить"
                  className={commentButtonClassName}
                  isDisabled={isBusy}
                  size="sm"
                  variant="ghost"
                  onPress={() => void handleSave()}
                >
                  <Check className="size-3.5" />
                </Button>
              ) : (
                <>
                  <Button
                    isIconOnly
                    aria-label="Редактировать"
                    className={commentButtonClassName}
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
                  <Button
                    isIconOnly
                    aria-label="Удалить"
                    className={commentButtonClassName}
                    isDisabled={isBusy}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDelete()}
                  >
                    <TrashBin className="size-3.5" />
                  </Button>
                </>
              )}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
