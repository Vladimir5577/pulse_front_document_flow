'use client';

import { ArrowDownToLine, CircleCheck, File as FileIcon, Magnifier } from '@gravity-ui/icons';
import { Button, Chip, Disclosure, Spinner } from '@heroui/react';
import Link from 'next/link';
import { useCallback, useState } from 'react';

import { ChainOfThought } from '@/components/ChainOfThought';
import { PromptInput } from '@/components/PromptInput';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppSelector } from '@/redux/hooks';
import type { NewsComment, NewsCommentsResponse, NewsDetail, NewsFile, NewsItem } from '@/types/features/news';

import { getNewsTypeStyle } from './newsTypeStyle';

interface NewsPostCardProps {
  item: NewsItem;
}

const COMMENTS_PAGE_LIMIT = 20;

export function NewsPostCard({ item }: NewsPostCardProps) {
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const author = item.author?.name ?? 'Автор не указан';
  const dateLabel = item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана';
  const typeStyle = getNewsTypeStyle(item.type?.value);

  const [isExpanded, setIsExpanded] = useState(false);

  const [files, setFiles] = useState<NewsFile[]>([]);
  const [filesLoaded, setFilesLoaded] = useState(false);
  const [filesLoading, setFilesLoading] = useState(false);

  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [comments, setComments] = useState<NewsComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentCount, setCommentCount] = useState(item.commentCount);

  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  const loadFiles = useCallback(async () => {
    if (filesLoaded || filesLoading) return;
    setFilesLoading(true);
    try {
      const data = await apiFetch<NewsDetail>(`/spa/api/posts/${item.id}`, {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(),
      });
      setFiles(data.files ?? []);
      setFilesLoaded(true);
    } catch {
      // Ошибка уже обработана apiFetch (toast)
    } finally {
      setFilesLoading(false);
    }
  }, [authHeaders, filesLoaded, filesLoading, item.id]);

  const loadComments = useCallback(async () => {
    if (commentsLoaded || commentsLoading) return;
    setCommentsLoading(true);
    try {
      const query = new URLSearchParams({ offset: '0', limit: String(COMMENTS_PAGE_LIMIT) });
      const data = await apiFetch<NewsCommentsResponse>(
        `/spa/api/posts/${item.id}/comments?${query.toString()}`,
        { method: 'GET', credentials: 'include', headers: authHeaders() },
      );
      setComments(data.items);
      setCommentCount(data.total);
      setCommentsLoaded(true);
    } catch {
      // Ошибка уже обработана apiFetch (toast)
    } finally {
      setCommentsLoading(false);
    }
  }, [authHeaders, commentsLoaded, commentsLoading, item.id]);

  const handleCardExpandedChange = useCallback(
    (next: boolean) => {
      setIsExpanded(next);
      if (next) {
        void loadFiles();
      }
    },
    [loadFiles],
  );

  const handleCommentsExpandedChange = useCallback(
    (next: boolean) => {
      setCommentsExpanded(next);
      if (next) {
        void loadComments();
      }
    },
    [loadComments],
  );

  const handleCommentSubmit = useCallback(async () => {
    const trimmed = commentText.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const created = await apiFetch<NewsComment>(`/spa/api/posts/${item.id}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      setComments((prev) => [created, ...prev]);
      setCommentCount((prev) => prev + 1);
      setCommentText('');
    } catch {
      // Ошибка уже обработана apiFetch (toast)
    } finally {
      setSubmitting(false);
    }
  }, [authHeaders, commentText, item.id, submitting]);

  return (
    <article className="border-default-200 bg-surface flex gap-3 rounded-2xl border p-4 shadow-sm">
      <div className="flex shrink-0 flex-wrap items-start gap-1.5 pt-0.5">
        <Chip size="sm" color={typeStyle.chipColor} variant="soft">
          {item.type?.label ?? 'Публикация'}
        </Chip>
        {item.isRequiredAcknowledgment ? (
          <Chip size="sm" color="warning" variant="soft">
            Требует ознакомления
          </Chip>
        ) : null}
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        <h3 className="text-sm font-semibold md:text-base">
          <Link href={`/news/${item.id}`} className="hover:underline">
            {item.title ?? 'Без заголовка'}
          </Link>
        </h3>

        <Disclosure
          className="border-default-200 bg-default-100 rounded-xl border"
          isExpanded={isExpanded}
          onExpandedChange={handleCardExpandedChange}
        >
          <Disclosure.Heading>
            <Disclosure.Trigger className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-sm">
              <CircleCheck className="size-4 shrink-0" style={{ color: typeStyle.iconColor }} />
              <span className="text-muted min-w-0 flex-1 truncate text-left">
                {author} · {dateLabel}
              </span>
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body className="space-y-4 px-3 pb-3">
              {item.content ? (
                <p className="text-muted text-sm whitespace-pre-line">{item.content}</p>
              ) : (
                <p className="text-muted text-sm italic">Текст публикации отсутствует.</p>
              )}

              {item.coverThumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.coverThumbnailUrl}
                  alt={item.title ?? 'Обложка публикации'}
                  className="h-40 w-full rounded-lg object-cover"
                />
              ) : null}

              <section className="space-y-1.5">
                <p className="text-muted text-xs font-medium">Вложения</p>
                {filesLoading ? (
                  <div className="flex justify-center py-3">
                    <Spinner size="sm" color="accent" />
                  </div>
                ) : files.length > 0 ? (
                  <ul className="border-default-200 flex flex-col gap-1 rounded-xl border p-2">
                    {files.map((file) => (
                      <li
                        key={file.id ?? `${file.title}-${file.downloadUrl}`}
                        className="hover:bg-default-100 flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileIcon className="text-muted size-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-foreground truncate text-sm">{file.title ?? 'Файл'}</p>
                            <p className="text-muted text-xs">
                              {file.extension ? file.extension.toUpperCase() : 'Без расширения'}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          {file.downloadUrl ? (
                            <Button
                              isIconOnly
                              aria-label={`Скачать ${file.title ?? 'файл'}`}
                              size="sm"
                              variant="ghost"
                              onPress={() =>
                                window.open(file.downloadUrl ?? '', '_blank', 'noopener,noreferrer')
                              }
                            >
                              <ArrowDownToLine className="size-3.5" />
                            </Button>
                          ) : null}
                          {file.previewUrl ? (
                            <Button
                              isIconOnly
                              aria-label={`Просмотр ${file.title ?? 'файл'}`}
                              size="sm"
                              variant="ghost"
                              onPress={() =>
                                window.open(file.previewUrl ?? '', '_blank', 'noopener,noreferrer')
                              }
                            >
                              <Magnifier className="size-3.5" />
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted text-sm">Нет вложений</p>
                )}
              </section>

              <ChainOfThought isExpanded={commentsExpanded} onExpandedChange={handleCommentsExpandedChange}>
                <ChainOfThought.Trigger>Комментарии: {commentCount}</ChainOfThought.Trigger>
                <ChainOfThought.Content>
                  <div className="space-y-3">
                    {commentsLoading ? (
                      <div className="flex justify-center py-3">
                        <Spinner size="sm" color="accent" />
                      </div>
                    ) : comments.length > 0 ? (
                      <ChainOfThought.Steps>
                        {comments.map((comment) => (
                          <ChainOfThought.Step
                            key={comment.id ?? `${comment.createdAt}-${comment.author?.name}`}
                            label={
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="text-foreground font-medium">
                                  {comment.author?.name ?? 'Пользователь'}
                                </span>
                                <span>·</span>
                                <span>
                                  {comment.createdAt
                                    ? formatDateTimeHumanized(comment.createdAt)
                                    : 'Дата не указана'}
                                </span>
                              </span>
                            }
                          >
                            <p className="whitespace-pre-line">{comment.content ?? ''}</p>
                          </ChainOfThought.Step>
                        ))}
                      </ChainOfThought.Steps>
                    ) : (
                      <p className="text-muted text-sm">Комментариев пока нет.</p>
                    )}

                    <PromptInput
                      value={commentText}
                      isSubmitting={submitting}
                      onValueChange={setCommentText}
                      onSubmit={() => void handleCommentSubmit()}
                    />
                  </div>
                </ChainOfThought.Content>
              </ChainOfThought>
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>
      </div>
    </article>
  );
}
