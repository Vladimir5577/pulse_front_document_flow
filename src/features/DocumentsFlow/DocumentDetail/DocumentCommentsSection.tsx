'use client';

import { File as FileIcon, Xmark } from '@gravity-ui/icons';
import { Button, Label, Spinner, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';
import { useCallback, useRef, useState } from 'react';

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

import { DocumentCommentItem } from './DocumentCommentItem';

type DocumentCommentsSectionProps = {
  documentId: number;
  comments: DocumentCommentDto[];
  canComment?: boolean;
  direction?: 'outgoing' | 'incoming';
  className?: string;
};

export function DocumentCommentsSection({
  documentId,
  comments,
  canComment = false,
  direction = 'outgoing',
  className,
}: DocumentCommentsSectionProps) {
  const dispatch = useAppDispatch();
  const currentUserId = useAppSelector((state) => state.auth.user?.id ?? null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      const existing = new Set(current.map((file) => `${file.name}:${file.size}:${file.lastModified}`));
      const next = [...current];
      for (const file of files) {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (!existing.has(key)) {
          next.push(file);
        }
      }
      return next;
    });
  }, []);

  const handleRemoveSelectedFile = useCallback((index: number) => {
    setSelectedFiles((current) => current.filter((_, fileIndex) => fileIndex !== index));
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
    } finally {
      setIsSubmitting(false);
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

  const canSubmit = trimmedBodyOrFiles(body, selectedFiles) && !isSubmitting;

  return (
    <Widget className={cn('flex w-full flex-col', className)}>
      <Widget.Header>
        <Widget.Title>Комментарии{comments.length > 0 ? ` (${comments.length})` : ''}</Widget.Title>
      </Widget.Header>
      <Widget.Content className="flex flex-col gap-3 !overflow-visible">
        {comments.length > 0 ? (
          <div className="flex flex-col gap-3">
            {comments.map((comment) => (
              <DocumentCommentItem
                key={comment.id}
                comment={comment}
                documentId={documentId}
                isOwn={currentUserId === comment.authorId}
                onDelete={handleDelete}
                onUpdate={handleUpdate}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted text-sm">Комментариев пока нет</p>
        )}

        {canComment ? (
          <div className="border-separator flex flex-col gap-2 border-t pt-3">
            <TextField className="w-full" name="document-comment">
              <Label className="sr-only">Комментарий</Label>
              <TextArea
                disabled={isSubmitting}
                placeholder="Напишите комментарий..."
                rows={2}
                value={body}
                variant="secondary"
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    void handleSubmit();
                  }
                }}
              />
            </TextField>

            {selectedFiles.length > 0 ? (
              <ul className="border-border flex flex-col gap-1 rounded-xl border p-2">
                {selectedFiles.map((file, index) => (
                  <li
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileIcon className="text-muted size-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-foreground truncate text-sm">{file.name}</p>
                        <p className="text-muted text-xs">{formatFileSize(file.size)}</p>
                      </div>
                    </div>
                    <Button
                      isIconOnly
                      aria-label={`Убрать ${file.name}`}
                      isDisabled={isSubmitting}
                      size="sm"
                      variant="ghost"
                      onPress={() => handleRemoveSelectedFile(index)}
                    >
                      <Xmark className="size-3" />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex items-center gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <input
                  ref={fileInputRef}
                  multiple
                  className="hidden"
                  type="file"
                  onChange={handleSelectFiles}
                />
                <Button
                  className="min-w-0 flex-1 sm:flex-none"
                  isDisabled={isSubmitting}
                  size="sm"
                  variant="outline"
                  onPress={() => fileInputRef.current?.click()}
                >
                  Выбрать файлы
                </Button>
                <span className="text-muted hidden shrink-0 text-xs sm:inline">до 25 МБ на файл</span>
              </div>
              <Button
                className="shrink-0"
                isDisabled={!canSubmit}
                size="sm"
                variant="primary"
                onPress={() => void handleSubmit()}
              >
                {isSubmitting ? <Spinner size="sm" color="current" /> : 'Отправить'}
              </Button>
            </div>
            <span className="text-muted text-xs sm:hidden">до 25 МБ на файл</span>
          </div>
        ) : null}
      </Widget.Content>
    </Widget>
  );
}

function trimmedBodyOrFiles(body: string, files: File[]): boolean {
  return body.trim().length > 0 || files.length > 0;
}
