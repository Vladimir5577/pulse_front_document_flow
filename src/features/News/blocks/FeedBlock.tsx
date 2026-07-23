'use client';

import { CopyTransparent } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { EmptyState, Segment } from '@heroui-pro/react';
import { useCallback } from 'react';

import { Pagination } from '@/components/Pagination';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { newsActiveOnlyChanged } from '@/redux/news/newsSlice';
import { fetchNewsList } from '@/redux/news/newsThunk';
import { NewsPostCard } from '../NewsPostCard';

export function FeedBlock() {
  const dispatch = useAppDispatch();
  const {
    items,
    page,
    pageSize,
    total,
    unacknowledgedOnly,
    activeOnly,
    loading,
    error,
  } = useAppSelector((state) => state.news);
  const userRoles = useAppSelector((state) => state.auth.user?.roles ?? []);
  const canCreatePost = userRoles.includes('ROLE_MANAGER') || userRoles.includes('ROLE_ADMIN');

  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  const handlePageChange = useCallback(
    (nextPage: number) => {
      void dispatch(fetchNewsList({ page: nextPage }));
    },
    [dispatch],
  );

  const handleActiveOnlyChange = useCallback(
    (nextActiveOnly: boolean) => {
      if (nextActiveOnly === activeOnly) {
        return;
      }
      dispatch(newsActiveOnlyChanged(nextActiveOnly));
      void dispatch(fetchNewsList({ page: 1, activeOnly: nextActiveOnly }));
    },
    [activeOnly, dispatch],
  );

  const renderContent = () => {
    if (loading && items.length === 0) {
      return (
        <div className="flex justify-center py-16">
          <Spinner size="lg" color="accent" />
        </div>
      );
    }

    if (!loading && items.length === 0) {
      return (
        <EmptyState className="rounded-2xl border border-default-200 bg-surface p-6 py-12 shadow-sm">
          <EmptyState.Header>
            <EmptyState.Media variant="icon">
              <CopyTransparent className="size-8 text-muted" />
            </EmptyState.Media>
            <EmptyState.Title>
              {unacknowledgedOnly
                ? 'Нет публикаций, требующих ознакомления'
                : activeOnly
                  ? 'Публикаций пока нет'
                  : 'Нет неопубликованных'}
            </EmptyState.Title>
            <EmptyState.Description>
              {unacknowledgedOnly
                ? 'Все обязательные публикации уже вами ознакомлены.'
                : activeOnly
                  ? 'По выбранному фильтру не найдено активных публикаций.'
                  : 'Черновиков и скрытых публикаций пока нет.'}
            </EmptyState.Description>
          </EmptyState.Header>
        </EmptyState>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {items.map((item) => (
          <NewsPostCard key={item.id} item={item} />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {error && (
        <div
          className="rounded-xl bg-danger/10 border border-danger/20 p-3 text-danger text-sm"
          role="alert"
        >
          {error}
        </div>
      )}

      {canCreatePost && (
        <Segment
          size="sm"
          className="w-full"
          selectedKey={activeOnly ? 'published' : 'unpublished'}
          aria-label="Фильтр публикации"
          onSelectionChange={(key) => handleActiveOnlyChange(String(key) === 'published')}
        >
          <Segment.Item id="published" className="flex-1 font-semibold">
            Опубликованные
          </Segment.Item>
          <Segment.Item id="unpublished" className="flex-1 font-semibold">
            Неопубликованные
          </Segment.Item>
        </Segment>
      )}

      <div id="tour-news-feed">{renderContent()}</div>

      {totalPages > 1 && (
        <div className="rounded-2xl border border-default-200 bg-surface p-3 shadow-sm">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={pageSize}
            isLoading={loading}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
}
