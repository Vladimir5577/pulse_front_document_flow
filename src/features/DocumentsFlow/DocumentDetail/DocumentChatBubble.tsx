'use client';

import { Check, Pencil, TrashBin } from '@gravity-ui/icons';
import { Button, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  formatDocumentCommentDate,
  isDocumentCommentEdited,
} from '@/features/DocumentsFlow/documentCommentUtils';
import {
  commentButtonClassName,
  getAuthorColor,
} from '@/features/Projects/utils/commentsUtils';
import type { DocumentCommentDto } from '@/types/features/documentsFlow';

import { DocumentChatFile } from './DocumentChatFile';

type DocumentChatBubbleProps = {
  comment: DocumentCommentDto;
  documentId: number;
  direction: 'incoming' | 'outgoing';
  isOwn: boolean;
  onUpdate: (commentId: number, body: string) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
  onFilePreview?: (fileId: number) => void;
};

export function DocumentChatBubble({
  comment,
  documentId,
  direction,
  isOwn,
  onUpdate,
  onDelete,
  onFilePreview,
}: DocumentChatBubbleProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [isBusy, setIsBusy] = useState(false);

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
        className={
          isEditing
            ? 'min-w-0 w-full rounded-2xl border-s-2 px-3.5 py-2.5 shadow-surface'
            : isOwn
              ? 'min-w-0 rounded-2xl rounded-br-md border-s-2 px-3.5 py-2.5 shadow-surface'
              : 'min-w-0 rounded-2xl rounded-bl-md border-s-2 px-3.5 py-2.5 shadow-surface'
        }
        style={{
          borderLeftColor: authorColor,
          borderRightColor: isOwn ? authorColor : 'transparent',
          backgroundColor: `color-mix(in srgb, ${authorColor} ${mixPercent}%, transparent)`,
        }}
      >
        <span
          className="mb-1 block text-xs font-semibold"
          style={{ color: `color-mix(in srgb, ${authorColor} 30%, var(--foreground))` }}
        >
          {authorName}
        </span>

        {isEditing ? (
          <TextField className="w-full" name={`edit-document-chat-${comment.id}`}>
            <TextArea
              ref={textareaRef}
              aria-label="Редактировать комментарий"
              className="box-border min-h-[72px] w-full max-w-full rounded-2xl"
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
          <ul className="mt-2 flex flex-col gap-2">
            {comment.files.map((file) => (
              <li key={file.id}>
                <DocumentChatFile
                  canEdit={(comment.canEditFiles ?? canManage) && !isEditing}
                  direction={direction}
                  disabled={isBusy}
                  documentId={documentId}
                  file={file}
                  onPreview={onFilePreview ? () => onFilePreview(file.id) : undefined}
                />
              </li>
            ))}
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
