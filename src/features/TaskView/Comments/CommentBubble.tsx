'use client';

import { Check, Paperclip, Pencil, TrashBin, Xmark } from '@gravity-ui/icons';
import { Button, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AttachmentAddZone } from '@/components/Attachments';
import { kanbanAttachmentsPath } from '@/redux/taskView/thunks/attachments';
import { useConfirm } from '@/components/Dialog';
import { WikiText, wrapBareUrls } from '@/components/WikiText';
import type { BoardCardAttachment, BoardCardComment } from '@/types/features/projects';
import {
  acceptCommentFiles,
  commentButtonClassName,
  formatChatMessageDate,
  getAuthorColor,
  isCommentEdited,
  MAX_COMMENT_ATTACHMENTS,
} from '@/features/Projects/utils/commentsUtils';
import type { AttachmentFileButton } from '@/components/Attachments/AttachmentFile';
import { CommentFile } from './CommentFile';
import { DraftFileChips } from './DraftFileChips';

const COMMENT_VIEW_BUTTONS: readonly AttachmentFileButton[] = ['download'];
const COMMENT_EDIT_BUTTONS: readonly AttachmentFileButton[] = ['download', 'delete'];

/** Что накопилось за правку комментария; применяется разом при сохранении. */
export type CommentEditChanges = {
  /** Новый текст; `undefined` — не менялся. */
  body?: string;
  addedFiles: File[];
  removedFiles: BoardCardAttachment[];
};

type ChatCommentBubbleProps = {
  cardId: number;
  comment: BoardCardComment;
  isOwn: boolean;
  canEdit: boolean;
  /** Файлы ещё летят на сервер (пузырь-черновик). */
  isPending?: boolean;
  onShowReaders?: () => void;
  onSave: (commentId: number, changes: CommentEditChanges) => Promise<void>;
  onDelete: (commentId: number) => Promise<void>;
  onRegisterDrop: (add: ((files: File[]) => void) | null) => void;
};

export function CommentBubble({
  cardId,
  comment,
  isOwn,
  canEdit,
  isPending = false,
  onShowReaders,
  onSave,
  onDelete,
  onRegisterDrop,
}: ChatCommentBubbleProps) {
  const confirmDialog = useConfirm();
  const containerRef = useRef<HTMLDivElement>(null);
  // Клик по вложению выключает сохранение по клику снаружи до закрытия задачи.
  const outsideSaveDisabledRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  // Файлы правки живут в черновике: на сервер уходят только при сохранении, Esc их сбрасывает.
  const [addedFiles, setAddedFiles] = useState<File[]>([]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setDraft(comment.body);
    }
  }, [comment.body, isEditing]);

  useEffect(() => {
    if (!isEditing) return;

    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea || textarea.disabled) return;
      textarea.focus();
      const len = textarea.value.length;
      textarea.setSelectionRange(len, len);
      textarea.scrollTop = textarea.scrollHeight;
    });
  }, [isEditing]);

  const authorColor = getAuthorColor(comment.authorName);
  const mixPercent = isOwn ? 18 : 10;
  const files = comment.attachments ?? [];
  // Что увидит читатель после сохранения: файлы без снятых плюс добавленные.
  const keptFiles = isEditing ? files.filter((file) => !removedIds.includes(file.id)) : files;
  const visibleCount = keptFiles.length + addedFiles.length;
  const filesChanged = addedFiles.length > 0 || removedIds.length > 0;
  const wouldBeEmpty = !draft.trim() && visibleCount === 0;

  const cancelEdit = useCallback(() => {
    setDraft(comment.body);
    setAddedFiles([]);
    setRemovedIds([]);
    setIsEditing(false);
  }, [comment.body]);

  const handleSave = useCallback(async () => {
    const trimmed = wrapBareUrls(draft.trim());
    const bodyChanged = trimmed !== comment.body;
    if (!bodyChanged && !filesChanged) {
      cancelEdit();
      return;
    }
    if (wouldBeEmpty) return;

    setIsBusy(true);
    try {
      await onSave(comment.id, {
        body: bodyChanged ? trimmed : undefined,
        addedFiles,
        removedFiles: (comment.attachments ?? []).filter((file) => removedIds.includes(file.id)),
      });
      cancelEdit();
    } catch {
      // Что успело лечь — уже в comment.attachments; упавшие файлы не повторяем (тост показан),
      // текст и снятые файлы остаются в черновике — можно сохранить ещё раз.
      setAddedFiles([]);
    } finally {
      setIsBusy(false);
    }
  }, [
    addedFiles,
    cancelEdit,
    comment.attachments,
    comment.body,
    comment.id,
    draft,
    filesChanged,
    onSave,
    removedIds,
    wouldBeEmpty,
  ]);

  useEffect(() => {
    if (!isEditing) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-attachment-tile]')) {
        outsideSaveDisabledRef.current = true;
      }
      if (outsideSaveDisabledRef.current) return;

      const container = containerRef.current;
      if (!container || container.contains(event.target as Node)) return;
      if (isBusy) return;

      const changed = draft.trim() !== comment.body || filesChanged;
      if (changed && !wouldBeEmpty) {
        void handleSave();
        return;
      }

      cancelEdit();
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [cancelEdit, comment.body, draft, filesChanged, handleSave, isBusy, isEditing, wouldBeEmpty]);

  const handleAddFiles = useCallback(
    (picked: File[]) => {
      if (isBusy) return;
      if (!acceptCommentFiles(picked, visibleCount)) return;
      setAddedFiles((prev) => [...prev, ...picked]);
    },
    [isBusy, visibleCount],
  );

  useEffect(() => {
    if (!isEditing) return;
    onRegisterDrop(handleAddFiles);
    return () => onRegisterDrop(null);
  }, [handleAddFiles, isEditing, onRegisterDrop]);

  const handleDelete = async () => {
    const confirmed = await confirmDialog({
      title: 'Удалить комментарий?',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!confirmed) return;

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
      data-comment-id={comment.id > 0 ? comment.id : undefined}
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
          {comment.authorName}
        </span>

        {isEditing ? (
          <TextField className="w-full" name={`edit-comment-${comment.id}`}>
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
                if (e.key === 'Enter' && e.ctrlKey) {
                  e.preventDefault();
                  const el = e.currentTarget;
                  el.setRangeText('\n', el.selectionStart, el.selectionEnd, 'end');
                  setDraft(el.value);
                  return;
                }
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
            <WikiText text={comment.body} />
          </p>
        ) : null}

        {visibleCount > 0 && (
          <div className={`flex flex-wrap gap-2${comment.body || isEditing ? ' mt-2' : ''}`}>
            {keptFiles.map((attachment) => (
              <CommentFile
                key={attachment.id}
                activeButtons={isEditing ? COMMENT_EDIT_BUTTONS : COMMENT_VIEW_BUTTONS}
                attachment={attachment}
                path={kanbanAttachmentsPath(cardId, comment.id)}
                isPending={isPending}
                // Последний файл у комментария без текста не снимаем — иначе останется пустое сообщение.
                deleteDisabled={isBusy || (!draft.trim() && visibleCount <= 1)}
                onDelete={
                  isEditing ? () => setRemovedIds((prev) => [...prev, attachment.id]) : undefined
                }
              />
            ))}
            {/* Пока сохраняем, загруженные файлы приходят в comment.attachments — чипы прячем, чтобы не двоились. */}
            {!isBusy && (
              <DraftFileChips
                activeButtons={COMMENT_EDIT_BUTTONS}
                files={addedFiles}
                onDelete={(index) => setAddedFiles((prev) => prev.filter((_, i) => i !== index))}
              />
            )}
          </div>
        )}

        <div className="text-muted mt-1.5 flex w-full flex-wrap items-center gap-1 text-xs">
          <span>
            {formatChatMessageDate(comment.createdAt)}
            {isCommentEdited(comment) && <span className="ms-1 italic">(ред.)</span>}
          </span>

          {onShowReaders && !isEditing && (
            <span className="inline-flex" title="Кто просмотрел">
              <Button
                isIconOnly
                aria-label="Кто просмотрел"
                className="text-muted h-5 w-5 min-w-5"
                size="sm"
                variant="ghost"
                onPress={onShowReaders}
              >
                <Check className="size-3.5" />
              </Button>
            </span>
          )}

          {isOwn && (
            <span
              aria-hidden={!canEdit}
              className={`ms-auto inline-flex h-8 shrink-0 items-center justify-end ${
                isEditing ? 'gap-1' : 'w-[4.25rem] gap-0.5'
              }`}
            >
              {canEdit && isEditing && (
                <AttachmentAddZone
                  disabled={isBusy || visibleCount >= MAX_COMMENT_ATTACHMENTS}
                  variant="trigger"
                  onAttachmentAdd={handleAddFiles}
                >
                  <span className="inline-flex" title="Прикрепить файл">
                    <Button
                      isIconOnly
                      aria-label="Прикрепить файл"
                      isDisabled={isBusy || visibleCount >= MAX_COMMENT_ATTACHMENTS}
                      size="sm"
                      variant="tertiary"
                    >
                      <Paperclip className="size-3.5" />
                    </Button>
                  </span>
                </AttachmentAddZone>
              )}
              {canEdit && isEditing && (
                <span className="inline-flex" title="Отменить">
                  <Button
                    isIconOnly
                    aria-label="Отменить"
                    isDisabled={isBusy}
                    size="sm"
                    variant="tertiary"
                    onPress={cancelEdit}
                  >
                    <Xmark className="size-3.5" />
                  </Button>
                </span>
              )}
              {canEdit && !isEditing && (
                <span className="inline-flex" title="Удалить комментарий">
                  <Button
                    isIconOnly
                    aria-label="Удалить комментарий"
                    className={commentButtonClassName}
                    isDisabled={isBusy}
                    size="sm"
                    variant="ghost"
                    onPress={() => void handleDelete()}
                  >
                    <TrashBin className="size-3.5" />
                  </Button>
                </span>
              )}
              {canEdit &&
                (isEditing ? (
                  <span className="inline-flex" title="Сохранить комментарий">
                    <Button
                      isIconOnly
                      aria-label="Сохранить комментарий"
                      isDisabled={isBusy || wouldBeEmpty}
                      size="sm"
                      variant="primary"
                      onPress={() => void handleSave()}
                    >
                      <Check className="size-3.5" />
                    </Button>
                  </span>
                ) : (
                  <span className="inline-flex" title="Редактировать комментарий">
                    <Button
                      isIconOnly
                      aria-label="Редактировать комментарий"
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
                  </span>
                ))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
