'use client';

import { ArrowRotateRight, ArrowUp, ChevronDown, File as FileIcon, Paperclip, Xmark } from '@gravity-ui/icons';
import { Badge, Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/components/Toast';
import { getOversizedDocumentCommentFiles } from '@/features/DocumentsFlow/documentCommentUtils';
import { formatFileSize, cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchIncomingDocument, fetchOutgoingDocument } from '@/redux/documentsFlow/documentsFlowThunk';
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
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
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
  expanded: expandedProp,
  onExpandedChange,
}: DocumentChatSectionProps) {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const expanded = expandedProp ?? internalExpanded;
  const setExpanded = (next: boolean | ((value: boolean) => boolean)) => {
    const value = typeof next === 'function' ? next(expanded) : next;
    if (expandedProp === undefined) setInternalExpanded(value);
    onExpandedChange?.(value);
  };
  const [body, setBody] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCommentId, setCreatedCommentId] = useState<number | null>(null);
  const isSubmittingRef = useRef(false);

  const sortedComments = [...comments].sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    if (aTime !== bTime) return aTime - bTime;
    return a.id - b.id;
  });

  const lastCommentId = sortedComments.at(-1)?.id ?? 0;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const run = () => {
      const end = endRef.current;
      if (!end) return;
      const composerH = composerRef.current?.getBoundingClientRect().height ?? 0;
      end.style.scrollMarginBottom = `${composerH + 16}px`;
      end.scrollIntoView({ behavior, block: 'end' });
    };
    // два кадра — после layout нового пузыря
    requestAnimationFrame(() => {
      requestAnimationFrame(run);
    });
  }, []);

  useEffect(() => {
    if (!expanded) return;
    scrollToBottom('smooth');
    // вложения / sticky-футер могут дорисоваться после layout
    const t = window.setTimeout(() => scrollToBottom('smooth'), 160);
    return () => window.clearTimeout(t);
  }, [documentId, expanded, lastCommentId, sortedComments.length, scrollToBottom]);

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
    if (!canComment || isSubmittingRef.current) return;
    if (createdCommentId === null && !trimmed && selectedFiles.length === 0) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      if (createdCommentId === null) {
        const comment = await dispatch(createDocumentComment(documentId, trimmed, selectedFiles));
        setCreatedCommentId(comment.id);
        setBody('');
        setSelectedFiles([]);
        toast.success('Комментарий добавлен');
      }
      try {
        // Отдельные вызовы: dispatch не принимает объединение двух разных thunk (TS2769).
        if (direction === 'incoming') {
          await dispatch(fetchIncomingDocument(documentId));
        } else {
          await dispatch(fetchOutgoingDocument(documentId));
        }
      } catch {
        toast.error('Не удалось обновить обсуждение', {
          description: 'Комментарий сохранён. Повторите обновление.',
        });
        return;
      }
      setCreatedCommentId(null);
      scrollToBottom('smooth');
      window.setTimeout(() => scrollToBottom('smooth'), 200);
    } catch {
      // apiFetch показывает toast
    } finally {
      isSubmittingRef.current = false;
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
    (createdCommentId !== null || body.trim().length > 0 || selectedFiles.length > 0) &&
    !isSubmitting && canComment;

  return (
    <div
      className={cn(
        'border-border bg-default/50 flex w-full flex-col overflow-hidden rounded-xl border',
        className,
      )}
    >
      <Button
        className={cn(
          'flex h-auto w-full items-center justify-between gap-2 px-3 py-2.5',
          expanded ? 'rounded-none bg-default/50 backdrop-blur-sm' : 'rounded-xl',
        )}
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
          <div className="border-border flex flex-col gap-3.5 border-t px-3 py-3">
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
              <p className="text-muted py-2 text-center text-sm">Нет комментариев</p>
            )}
            <div ref={endRef} aria-hidden className="pointer-events-none h-px w-full shrink-0" />
          </div>

          {canComment ? (
            <div
              ref={composerRef}
              className="border-border bg-default/50 sticky bottom-0 z-10 flex flex-col gap-2.5 border-t p-3 backdrop-blur-sm"
            >
              {selectedFiles.length > 0 ? (
                <ul className="flex flex-col gap-1.5 px-0.5">
                  {selectedFiles.map((file, index) => (
                    <li
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      className="border-border/50 bg-background/50 flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5"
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
                        className="rounded-full"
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
                    className="min-h-[76px] w-full rounded-2xl px-3.5 py-2.5"
                    disabled={isSubmitting || createdCommentId !== null}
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
                <div className="flex shrink-0 flex-col gap-1.5 pb-0.5">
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
                    className="rounded-full"
                    isDisabled={isSubmitting || createdCommentId !== null}
                    variant="outline"
                    onMouseDown={preventInputBlur}
                    onPress={() => fileInputRef.current?.click()}
                  >
                    <Paperclip className="size-4" />
                  </Button>
                  <Button
                    isIconOnly
                    aria-label={createdCommentId === null ? 'Отправить' : 'Обновить обсуждение'}
                    className="rounded-full"
                    isDisabled={!canSubmit}
                    variant="primary"
                    onMouseDown={preventInputBlur}
                    onPress={() => void handleSubmit()}
                  >
                    {isSubmitting ? (
                      <Spinner color="current" size="sm" />
                    ) : createdCommentId !== null ? (
                      <ArrowRotateRight className="size-4" />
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
