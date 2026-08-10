'use client';

import { ArrowUp, ChevronDown, File as FileIcon, Paperclip, Xmark } from '@gravity-ui/icons';
import { Badge, Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { getOversizedDocumentCommentFiles } from '@/features/DocumentsFlow/documentCommentUtils';
import { formatFileSize, cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  createDocumentComment,
  deleteDocumentComment,
  updateDocumentComment,
} from '@/redux/documentsFlow/documentsFlowThunkComments';
import type { DocumentCommentDto } from '@/types/features/documentsFlow';

import { DocumentChatBubble } from './DocumentChatBubble';

type DocumentChatSectionProps = {
  documentId: number;
  comments: DocumentCommentDto[];
  canComment?: boolean;
  direction?: 'outgoing' | 'incoming';
  className?: string;
  /** По умолчанию развёрнуто (основной блок вкладки). */
  defaultExpanded?: boolean;
};

function preventInputBlur(e: React.MouseEvent) {
  e.preventDefault();
}

export function DocumentChatSection({
  documentId,
  comments,
  canComment = false,
  direction = 'outgoing',
  className,
  defaultExpanded = true,
}: DocumentChatSectionProps) {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [body, setBody] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sortedComments = [...comments].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id - b.id;
  });

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = timelineRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
    });
  }, []);

  useEffect(() => {
    if (!expanded) return;
    scrollToBottom();
  }, [documentId, expanded, sortedComments.length, scrollToBottom]);

  const handleSelectFiles = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const oversized = getOversizedDocumentCommentFiles(files);
    if (oversized.length > 0) {
      const names = oversized.map((file) => `«${file.name}»`).join(', ');
      toast.error('Файл слишком большой', {
        description:
          oversized.length === 1
            ? `${names} больше 25 МБ.`
            : `${names} больше 25 МБ.`,
      });
      return;
    }

    setSelectedFiles((current) => {
      const existing = new Set(
        current.map((file) => `${file.name}:${file.size}:${file.lastModified}`),
      );
      const next = [...current];
      for (const file of files) {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (!existing.has(key)) next.push(file);
      }
      return next;
    });
  }, []);

  const handleSubmit = async () => {
    const trimmed = body.trim();
    if (!canComment || isSubmitting) return;
    if (!trimmed && selectedFiles.length === 0) return;

    setIsSubmitting(true);
    try {
      await dispatch(createDocumentComment(documentId, trimmed, selectedFiles, direction));
      setBody('');
      setSelectedFiles([]);
      toast.success('Комментарий добавлен');
      scrollToBottom();
    } finally {
      setIsSubmitting(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const handleUpdate = async (commentId: number, nextBody: string) => {
    await dispatch(updateDocumentComment(documentId, commentId, nextBody, direction));
    toast.success('Комментарий изменён');
  };

  const handleDelete = async (commentId: number) => {
    await dispatch(deleteDocumentComment(documentId, commentId, direction));
    toast.success('Комментарий удалён');
  };

  const canSubmit =
    (body.trim().length > 0 || selectedFiles.length > 0) && !isSubmitting && canComment;

  return (
    <div
      className={cn(
        'border-border bg-default/50 flex w-full flex-col overflow-hidden rounded-xl border',
        expanded && 'min-h-[280px]',
        className,
      )}
    >
      <Button
        className="flex h-auto w-full items-center justify-between gap-2 rounded-none px-3 py-2.5"
        variant="ghost"
        onPress={() => setExpanded((value) => !value)}
      >
        <span className="text-foreground inline-flex items-center gap-1.5 text-sm font-medium">
          Обсуждение
          {comments.length > 0 ? (
            <Badge
              className="static aspect-square min-h-7 min-w-7 rounded-full border-transparent transform-none font-semibold tabular-nums"
              color="accent"
              size="md"
              variant="soft"
            >
              {comments.length}
            </Badge>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            'text-muted size-4 shrink-0 transition-transform',
            expanded ? 'rotate-180' : '',
          )}
        />
      </Button>

      {expanded ? (
        <>
          <div
            ref={timelineRef}
            className="app-scrollbar border-border flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-t px-3 py-3"
            style={{ maxHeight: 'min(52vh, 480px)' }}
          >
            {sortedComments.length > 0 ? (
              sortedComments.map((comment) => (
                <DocumentChatBubble
                  key={comment.id}
                  comment={comment}
                  documentId={documentId}
                  isOwn={currentUserId === comment.authorId}
                  onDelete={handleDelete}
                  onUpdate={handleUpdate}
                />
              ))
            ) : (
              <p className="text-muted m-auto text-center text-sm">Нет комментариев</p>
            )}
          </div>

          {canComment ? (
            <div className="border-border flex flex-col gap-2 border-t p-2">
              {selectedFiles.length > 0 ? (
                <ul className="flex flex-col gap-1 px-1">
                  {selectedFiles.map((file, index) => (
                    <li
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileIcon className="text-muted size-3.5 shrink-0" />
                        <span className="text-foreground truncate text-xs">{file.name}</span>
                        <span className="text-muted shrink-0 text-xs">
                          {formatFileSize(file.size)}
                        </span>
                      </div>
                      <Button
                        isIconOnly
                        aria-label={`Убрать ${file.name}`}
                        isDisabled={isSubmitting}
                        size="sm"
                        variant="ghost"
                        onPress={() =>
                          setSelectedFiles((current) =>
                            current.filter((_, fileIndex) => fileIndex !== index),
                          )
                        }
                      >
                        <Xmark className="size-3" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="flex items-end gap-2">
                <TextField className="min-w-0 flex-1" name="document-chat-input">
                  <Label className="sr-only">Сообщение</Label>
                  <TextArea
                    ref={inputRef}
                    className="min-h-[72px] w-full"
                    disabled={isSubmitting}
                    placeholder="Написать комментарий..."
                    rows={3}
                    value={body}
                    variant="secondary"
                    onChange={(e) => setBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSubmit();
                      }
                    }}
                  />
                </TextField>
                <div className="flex shrink-0 flex-col gap-1">
                  <input
                    ref={fileInputRef}
                    multiple
                    className="hidden"
                    type="file"
                    onChange={handleSelectFiles}
                  />
                  <Button
                    isIconOnly
                    aria-label="Прикрепить файл"
                    isDisabled={isSubmitting}
                    variant="outline"
                    onMouseDown={preventInputBlur}
                    onPress={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="size-4" />
                  </Button>
                  <Button
                    isIconOnly
                    aria-label="Отправить"
                    isDisabled={!canSubmit}
                    variant="primary"
                    onMouseDown={preventInputBlur}
                    onPress={() => void handleSubmit()}
                  >
                    {isSubmitting ? (
                      <Spinner color="current" size="sm" />
                    ) : (
                      <ArrowUp className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
              <p className="text-muted px-1 text-[11px]">до 25 МБ на файл · Enter — отправить</p>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
