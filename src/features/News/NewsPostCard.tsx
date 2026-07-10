'use client';

import { ArrowDownToLine, ChevronDown, CircleCheck, File as FileIcon, Magnifier } from '@gravity-ui/icons';
import { Button, Chip, Spinner } from '@heroui/react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { ChainOfThought } from '@/components/ChainOfThought';
import { Pagination } from '@/components/Pagination';
import { PromptInput } from '@/components/PromptInput';
import { toast } from '@/components/Toast';
import { apiFetch } from '@/lib/api';
import { formatDateTimeHumanized } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { acknowledgeNews } from '@/redux/news/newsThunk';
import type { NewsComment, NewsCommentsResponse, NewsDetail, NewsFile, NewsItem } from '@/types/features/news';

import {
  isNewsAcknowledged,
  needsNewsAcknowledgment,
} from './newsAcknowledgment';
import { NewsPostCover } from './NewsPostCover';
import { getNewsCoverFallbackUrl, getNewsFeedCoverUrl } from './newsCover';
import { normalizeNewsCoverFields } from './newsNormalize';
import { getNewsTypeStyle } from './newsTypeStyle';

interface NewsPostCardProps {
  item: NewsItem;
}

const COMMENTS_PAGE_SIZE = 10;

export function NewsPostCard({ item }: NewsPostCardProps) {
  const dispatch = useAppDispatch();
  const acknowledgingPostId = useAppSelector((state) => state.news.acknowledgingPostId);
  const accessToken = useAppSelector((state) => state.auth.accessToken);

  const needsAcknowledgment = needsNewsAcknowledgment(item);
  const isAcknowledged = isNewsAcknowledged(item);
  const isAcknowledging = acknowledgingPostId === item.id;

  const author = item.author?.name ?? 'Автор не указан';
  const dateLabel = item.createdAt ? formatDateTimeHumanized(item.createdAt) : 'Дата не указана';
  const typeStyle = getNewsTypeStyle(item.type?.value);
  const listCover = getNewsFeedCoverUrl(item);
  const [resolvedCover, setResolvedCover] = useState<{
    url: string;
    fallback: string | null;
  } | null>(null);
  const coverUrl = listCover ?? resolvedCover?.url ?? null;
  const coverFallbackUrl =
    listCover !== null
      ? getNewsCoverFallbackUrl(item, coverUrl)
      : (resolvedCover?.fallback ?? null);
  const coverAlt = item.title ?? 'Обложка публикации';

  const [isExpanded, setIsExpanded] = useState(false);

  const [files, setFiles] = useState<NewsFile[]>([]);
  const [filesLoaded, setFilesLoaded] = useState(false);
  const [filesLoading, setFilesLoading] = useState(false);

  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [comments, setComments] = useState<NewsComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentCount, setCommentCount] = useState(item.commentCount);

  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  useEffect(() => {
    if (listCover) {
      return;
    }

    let cancelled = false;

    void apiFetch<NewsDetail>(`/spa/api/posts/${item.id}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    })
      .then((data) => {
        if (cancelled) {
          return;
        }

        const cover = normalizeNewsCoverFields(data as unknown as Record<string, unknown>);
        const url = getNewsFeedCoverUrl(cover);
        if (!url) {
          return;
        }

        setResolvedCover({
          url,
          fallback: getNewsCoverFallbackUrl(cover, url),
        });
      })
      .catch(() => {
        // Ошибка уже обработана apiFetch (toast)
      });

    return () => {
      cancelled = true;
    };
  }, [authHeaders, item.id, listCover]);

  const loadPostDetail = useCallback(async () => {
    const data = await apiFetch<NewsDetail>(`/spa/api/posts/${item.id}`, {
      method: 'GET',
      credentials: 'include',
      headers: authHeaders(),
    });

    setFiles(data.files ?? []);

    if (!listCover) {
      const cover = normalizeNewsCoverFields(data as unknown as Record<string, unknown>);
      const url = getNewsFeedCoverUrl(cover);
      if (url) {
        setResolvedCover({
          url,
          fallback: getNewsCoverFallbackUrl(cover, url),
        });
      }
    }

    setFilesLoaded(true);
  }, [authHeaders, item.id, listCover]);

  const loadComments = useCallback(
    async (page: number) => {
      if (commentsLoading) {
        return;
      }

      setCommentsLoading(true);
      try {
        const offset = (page - 1) * COMMENTS_PAGE_SIZE;
        const query = new URLSearchParams({
          offset: String(offset),
          limit: String(COMMENTS_PAGE_SIZE),
        });
        const data = await apiFetch<NewsCommentsResponse>(
          `/spa/api/posts/${item.id}/comments?${query.toString()}`,
          { method: 'GET', credentials: 'include', headers: authHeaders() },
        );
        setComments(data.items);
        setCommentCount(data.total);
        setCommentsPage(page);
        setCommentsLoaded(true);
      } catch {
        // Ошибка уже обработана apiFetch (toast)
      } finally {
        setCommentsLoading(false);
      }
    },
    [authHeaders, commentsLoading, item.id],
  );

  const handleCardExpandedChange = useCallback(
    (next: boolean) => {
      setIsExpanded(next);
      if (next && !filesLoaded && !filesLoading) {
        setFilesLoading(true);
        void loadPostDetail()
          .catch(() => {
            // Ошибка уже обработана apiFetch (toast)
          })
          .finally(() => {
            setFilesLoading(false);
          });
      }
    },
    [filesLoaded, filesLoading, loadPostDetail],
  );

  const handleCommentsExpandedChange = useCallback(
    (next: boolean) => {
      setCommentsExpanded(next);
      if (next && !commentsLoaded) {
        void loadComments(1);
      }
    },
    [commentsLoaded, loadComments],
  );

  const handleCommentsPageChange = useCallback(
    (page: number) => {
      void loadComments(page);
    },
    [loadComments],
  );

  const handleCommentSubmit = useCallback(async () => {
    const trimmed = commentText.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await apiFetch<NewsComment>(`/spa/api/posts/${item.id}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      setCommentCount((prev) => prev + 1);
      setCommentText('');
      void loadComments(1);
    } catch {
      // Ошибка уже обработана apiFetch (toast)
    } finally {
      setSubmitting(false);
    }
  }, [authHeaders, commentText, item.id, loadComments, submitting]);

  const handleAcknowledge = useCallback(async () => {
    if (!needsAcknowledgment || isAcknowledging) {
      return;
    }

    try {
      await dispatch(acknowledgeNews(item.id));
      toast.success('Статус обновлен', { description: 'Публикация отмечена как ознакомленная.' });
    } catch {
      // Ошибка уже обрабатывается apiFetch
    }
  }, [dispatch, isAcknowledging, item.id, needsAcknowledgment]);

  const commentsTotalPages = Math.max(1, Math.ceil(commentCount / COMMENTS_PAGE_SIZE));

  return (
    <article
      className={`border-default-200 bg-surface flex gap-3 rounded-2xl border p-4 shadow-sm ${
        needsAcknowledgment ? 'border-warning/40 bg-warning/5' : ''
      }`}
    >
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

        {item.isRequiredAcknowledgment ? (
          <div className="flex flex-wrap items-center gap-2">
            {isAcknowledged ? (
              <Chip size="sm" color="success" variant="soft">
                Ознакомлен
              </Chip>
            ) : (
              <Button
                size="sm"
                variant="primary"
                isDisabled={isAcknowledging}
                onPress={handleAcknowledge}
              >
                {isAcknowledging ? 'Сохраняем...' : 'Ознакомиться'}
              </Button>
            )}
          </div>
        ) : null}

        <div className="border-default-200 bg-default-100 overflow-hidden rounded-xl border">
          <button
            type="button"
            className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm"
            aria-expanded={isExpanded}
            onClick={() => handleCardExpandedChange(!isExpanded)}
          >
            <CircleCheck className="size-4 shrink-0" style={{ color: typeStyle.iconColor }} />
            <span className="text-muted min-w-0 flex-1 truncate">
              {author} · {dateLabel}
            </span>
            <ChevronDown
              className={`text-muted size-4 shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
            />
          </button>

          {coverUrl ? (
            <NewsPostCover
              src={coverUrl}
              fallbackSrc={coverFallbackUrl}
              alt={coverAlt}
              variant="feed"
              showDivider={isExpanded}
            />
          ) : null}

          {isExpanded ? (
            <div className="space-y-4 px-3 pb-3 pt-3">
              {item.content ? (
                <p className="text-muted text-sm whitespace-pre-line">{item.content}</p>
              ) : (
                <p className="text-muted text-sm italic">Текст публикации отсутствует.</p>
              )}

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
                      <div
                        className={
                          commentsLoading ? 'pointer-events-none space-y-3 opacity-60' : 'space-y-3'
                        }
                      >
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

                        {commentCount > COMMENTS_PAGE_SIZE ? (
                          <div className="border-default-200 border-t pt-3">
                            <Pagination
                              className="w-full"
                              currentPage={commentsPage}
                              totalPages={commentsTotalPages}
                              totalItems={commentCount}
                              itemsPerPage={COMMENTS_PAGE_SIZE}
                              isLoading={commentsLoading}
                              onPageChange={handleCommentsPageChange}
                            />
                          </div>
                        ) : null}
                      </div>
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
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
